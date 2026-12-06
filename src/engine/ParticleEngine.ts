import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  ColorPalette,
  DensityPreset,
  TemplateId,
} from '../types';
import { COLOR_PALETTES } from '../palettes';
import { generateTemplate, getTemplateMeta } from '../templates';
import {
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
} from '../shaders/particleShaders';
import {
  CinemaLensShader,
  GodRaysShader,
  NEBULA_DOME_FRAGMENT_SHADER,
  NEBULA_DOME_VERTEX_SHADER,
} from '../shaders/cinemaShaders';

export type QualityMode = 'auto' | 'max' | 'performance';

export class ParticleEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private godRaysPass: ShaderPass;
  private cinemaPass: ShaderPass;

  private particleCount: DensityPreset;
  private geometry!: THREE.InstancedBufferGeometry;
  private material!: THREE.ShaderMaterial;
  private mesh!: THREE.Mesh;
  private starField!: THREE.Points;
  private nebulaDome!: THREE.Mesh;
  private nebulaMat!: THREE.ShaderMaterial;
  private handOrbGroup!: THREE.Group;
  private handRingMat!: THREE.MeshBasicMaterial;
  private handCoreMat!: THREE.MeshBasicMaterial;

  private currentTemplate: TemplateId = 'heart';
  private currentPalette: ColorPalette = COLOR_PALETTES[0];
  private targetColorA = new THREE.Color(COLOR_PALETTES[0].colorA);
  private targetColorB = new THREE.Color(COLOR_PALETTES[0].colorB);
  private targetColorC = new THREE.Color(COLOR_PALETTES[0].colorC);

  private morphProgress = 1.0;
  private morphSpeed = 0.92;
  private fireworkMixTarget = 0.0;

  private expansionTarget = 1.0;
  private currentExpansion = 1.0;

  private hueShiftTarget = 0.0;
  private currentHueShift = 0.0;

  private handRotTargetX = 0.0;
  private handRotTargetY = 0.0;
  private handActiveTarget = 0.0;
  private handPosTarget = new THREE.Vector3(0, 0, 0);
  private pinchTarget = 0.0;
  private handControlled = false;

  private bloomEnabled = true;
  private dofEnabled = true;
  private burstTimer = -1.0;
  private elapsedTime = 0.0;
  private lastTimestamp = 0;
  private rafId: number | null = null;
  private isDisposed = false;

  // Adaptive quality: scale render resolution down/up to hold a smooth frame rate
  private basePixelRatio = 1.0;
  private perfScale = 1.0;
  private readonly perfSteps = [1.0, 0.85, 0.7, 0.55];
  private emaFrameMs = 16.0;
  private perfCheckTimer = 0.0;
  private perfTotalFrames = 0;
  // Quality governor mode: 'auto' adapts dynamically, 'max'/'performance' lock the scale
  private qualityMode: QualityMode = 'auto';

  private onFrameTelemetry?: (expansion: number, hueDeg: number) => void;

  constructor(
    container: HTMLElement,
    initialDensity: DensityPreset = 18000,
    onFrameTelemetry?: (expansion: number, hueDeg: number) => void
  ) {
    this.container = container;
    this.particleCount = initialDensity;
    this.onFrameTelemetry = onFrameTelemetry;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02040a');

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    this.camera.position.set(0, 0.35, 8.4);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      // Keep the framebuffer so we can grab a PNG of the final composited frame
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height);
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 16.0;
    this.controls.rotateSpeed = 0.68;

    // Linear HalfFloat render target preserves true HDR values for selective bloom
    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    // Tight threshold blooms only specular crystal glints, embers, and hot cores
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.52, // strength
      0.62, // radius
      0.60  // threshold
    );
    this.composer.addPass(this.bloomPass);

    // Volumetric god-rays: project light shafts from the key light through luminous matter
    this.godRaysPass = new ShaderPass(GodRaysShader);
    this.composer.addPass(this.godRaysPass);

    this.cinemaPass = new ShaderPass(CinemaLensShader);
    this.composer.addPass(this.cinemaPass);
    this.composer.addPass(new OutputPass());

    this.createNebulaDome();
    this.createBackgroundStars();
    this.createHandOrb();
    this.buildParticleCloud(this.particleCount, this.currentTemplate);

    // Align renderer + post pipeline to a consistent render resolution
    this.applyPerfScale();

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private createNebulaDome(): void {
    const geom = new THREE.SphereGeometry(68, 32, 24);
    this.nebulaMat = new THREE.ShaderMaterial({
      vertexShader: NEBULA_DOME_VERTEX_SHADER,
      fragmentShader: NEBULA_DOME_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uColorA: { value: this.targetColorA.clone() },
        uColorC: { value: this.targetColorC.clone() },
        uTime: { value: 0 },
      },
    });
    this.nebulaDome = new THREE.Mesh(geom, this.nebulaMat);
    this.scene.add(this.nebulaDome);
  }

  private createBackgroundStars(): void {
    const starCount = 2200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    // Realistic stellar blackbody tints (K-amber, G-white, B-blue)
    const starTints = [
      new THREE.Color('#ffd6a5'),
      new THREE.Color('#fff4e6'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#cde6ff'),
      new THREE.Color('#9ecaff'),
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 34;
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
      positions[i * 3] = r * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * sinPhi * Math.sin(theta);

      const tint = starTints[Math.floor(Math.random() * starTints.length)];
      const lum = 0.4 + Math.pow(Math.random(), 2.2) * 0.75;
      colors[i * 3] = tint.r * lum;
      colors[i * 3 + 1] = tint.g * lum;
      colors[i * 3 + 2] = tint.b * lum;
    }

    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 0.085,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starField = new THREE.Points(starGeom, starMat);
    this.scene.add(this.starField);
  }

  private createHandOrb(): void {
    this.handOrbGroup = new THREE.Group();

    const ringGeom = new THREE.RingGeometry(0.18, 0.22, 40);
    this.handRingMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeom, this.handRingMat);

    const coreGeom = new THREE.CircleGeometry(0.08, 24);
    this.handCoreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeom, this.handCoreMat);

    this.handOrbGroup.add(ring, core);
    this.scene.add(this.handOrbGroup);
  }

  private buildParticleCloud(count: DensityPreset, templateId: TemplateId): void {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.geometry.dispose();
      this.material.dispose();
    }

    const generated = generateTemplate(templateId, count);
    const meta = getTemplateMeta(templateId);

    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      seeds[i] = Math.random();
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = quad.index;
    this.geometry.attributes.position = quad.attributes.position;
    this.geometry.attributes.uv = quad.attributes.uv;
    this.geometry.instanceCount = count;

    this.geometry.setAttribute('aFromPos', new THREE.InstancedBufferAttribute(new Float32Array(generated.positions), 3));
    this.geometry.setAttribute('aTargetPos', new THREE.InstancedBufferAttribute(new Float32Array(generated.positions), 3));
    this.geometry.setAttribute('aFromNormal', new THREE.InstancedBufferAttribute(new Float32Array(generated.normals), 3));
    this.geometry.setAttribute('aTargetNormal', new THREE.InstancedBufferAttribute(new Float32Array(generated.normals), 3));
    this.geometry.setAttribute('aColorMix', new THREE.InstancedBufferAttribute(new Float32Array(generated.colorMix), 1));
    this.geometry.setAttribute('aTargetColorMix', new THREE.InstancedBufferAttribute(new Float32Array(generated.colorMix), 1));
    this.geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(generated.sizes), 1));
    this.geometry.setAttribute('aTargetSize', new THREE.InstancedBufferAttribute(new Float32Array(generated.sizes), 1));
    this.geometry.setAttribute('aMaterial', new THREE.InstancedBufferAttribute(new Float32Array(generated.material), 1));
    this.geometry.setAttribute('aTargetMaterial', new THREE.InstancedBufferAttribute(new Float32Array(generated.material), 1));
    this.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));

    const aspect = (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);

    this.material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 1.0 },
        uMorphSpeed: { value: this.morphSpeed },
        uExpansion: { value: this.currentExpansion },
        uFireworkMix: { value: meta.isFireworks ? 1.0 : 0.0 },
        uPointScale: { value: this.getPointScaleForDensity(count) },
        uBurstTime: { value: -1.0 },
        uHandPos: { value: new THREE.Vector3() },
        uHandActive: { value: 0.0 },
        uPinchStrength: { value: 0.0 },
        uAspect: { value: aspect },
        uFocalDistance: { value: this.camera.position.distanceTo(this.controls.target) },
        uDofEnabled: { value: this.dofEnabled ? 1.0 : 0.0 },
        uColorA: { value: this.targetColorA.clone() },
        uColorB: { value: this.targetColorB.clone() },
        uColorC: { value: this.targetColorC.clone() },
        uHueShift: { value: 0.0 },
        uBrightness: { value: 1.15 },
        // Physically-based key light (view space) shared conceptually with the god-ray pass
        uLightDir: { value: new THREE.Vector3(0.68, 0.58, 0.46).normalize() },
        // Aerial-perspective scattering toward the ambient deep-space sky
        uFogColor: { value: new THREE.Color('#0d1428') },
        uFogAmount: { value: 0.055 },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.rotation.set(meta.tiltX, 0, meta.tiltZ);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    this.morphProgress = 1.0;
    this.fireworkMixTarget = meta.isFireworks ? 1.0 : 0.0;
  }

  private getPointScaleForDensity(count: DensityPreset): number {
    if (count <= 8000) return 1.55;
    if (count <= 18000) return 1.16;
    return 0.90;
  }

  public setTemplate(id: TemplateId): void {
    if (id === this.currentTemplate && this.morphProgress >= 0.99) return;
    this.currentTemplate = id;

    const fromPosAttr = this.geometry.getAttribute('aFromPos') as THREE.InstancedBufferAttribute;
    const targetPosAttr = this.geometry.getAttribute('aTargetPos') as THREE.InstancedBufferAttribute;
    const fromNormAttr = this.geometry.getAttribute('aFromNormal') as THREE.InstancedBufferAttribute;
    const targetNormAttr = this.geometry.getAttribute('aTargetNormal') as THREE.InstancedBufferAttribute;
    const colAttr = this.geometry.getAttribute('aColorMix') as THREE.InstancedBufferAttribute;
    const targetColAttr = this.geometry.getAttribute('aTargetColorMix') as THREE.InstancedBufferAttribute;
    const sizeAttr = this.geometry.getAttribute('aSize') as THREE.InstancedBufferAttribute;
    const targetSizeAttr = this.geometry.getAttribute('aTargetSize') as THREE.InstancedBufferAttribute;
    const matAttr = this.geometry.getAttribute('aMaterial') as THREE.InstancedBufferAttribute;
    const targetMatAttr = this.geometry.getAttribute('aTargetMaterial') as THREE.InstancedBufferAttribute;
    const seedAttr = this.geometry.getAttribute('aSeed') as THREE.InstancedBufferAttribute;

    const fromPosArr = fromPosAttr.array as Float32Array;
    const targetPosArr = targetPosAttr.array as Float32Array;
    const fromNormArr = fromNormAttr.array as Float32Array;
    const targetNormArr = targetNormAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;
    const targetColArr = targetColAttr.array as Float32Array;
    const sizeArr = sizeAttr.array as Float32Array;
    const targetSizeArr = targetSizeAttr.array as Float32Array;
    const matArr = matAttr.array as Float32Array;
    const targetMatArr = targetMatAttr.array as Float32Array;
    const seedArr = seedAttr.array as Float32Array;

    const m = this.morphProgress;
    for (let i = 0; i < this.particleCount; i++) {
      const delay = seedArr[i] * 0.28;
      const localM = Math.min(1, Math.max(0, (m - delay) / 0.72));
      const eased = localM * localM * (3 - 2 * localM);

      const i3 = i * 3;
      fromPosArr[i3] = fromPosArr[i3] + (targetPosArr[i3] - fromPosArr[i3]) * eased;
      fromPosArr[i3 + 1] = fromPosArr[i3 + 1] + (targetPosArr[i3 + 1] - fromPosArr[i3 + 1]) * eased;
      fromPosArr[i3 + 2] = fromPosArr[i3 + 2] + (targetPosArr[i3 + 2] - fromPosArr[i3 + 2]) * eased;

      const nx = fromNormArr[i3] + (targetNormArr[i3] - fromNormArr[i3]) * eased;
      const ny = fromNormArr[i3 + 1] + (targetNormArr[i3 + 1] - fromNormArr[i3 + 1]) * eased;
      const nz = fromNormArr[i3 + 2] + (targetNormArr[i3 + 2] - fromNormArr[i3 + 2]) * eased;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      fromNormArr[i3] = nx / nLen;
      fromNormArr[i3 + 1] = ny / nLen;
      fromNormArr[i3 + 2] = nz / nLen;

      colArr[i] = colArr[i] + (targetColArr[i] - colArr[i]) * eased;
      sizeArr[i] = sizeArr[i] + (targetSizeArr[i] - sizeArr[i]) * eased;
      matArr[i] = matArr[i] + (targetMatArr[i] - matArr[i]) * eased;
    }

    const next = generateTemplate(id, this.particleCount);
    targetPosArr.set(next.positions);
    targetNormArr.set(next.normals);
    targetColArr.set(next.colorMix);
    targetSizeArr.set(next.sizes);
    targetMatArr.set(next.material);

    fromPosAttr.needsUpdate = true;
    targetPosAttr.needsUpdate = true;
    fromNormAttr.needsUpdate = true;
    targetNormAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    targetColAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    targetSizeAttr.needsUpdate = true;
    matAttr.needsUpdate = true;
    targetMatAttr.needsUpdate = true;

    this.morphProgress = 0.0;
    this.material.uniforms.uMorph.value = 0.0;

    const meta = getTemplateMeta(id);
    this.fireworkMixTarget = meta.isFireworks ? 1.0 : 0.0;
  }

  public setPalette(palette: ColorPalette): void {
    this.currentPalette = palette;
    this.targetColorA.set(palette.colorA);
    this.targetColorB.set(palette.colorB);
    this.targetColorC.set(palette.colorC);
  }

  public setDensity(count: DensityPreset): void {
    if (count === this.particleCount) return;
    this.particleCount = count;
    this.buildParticleCloud(count, this.currentTemplate);
  }

  public setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
  }

  public setDofEnabled(enabled: boolean): void {
    this.dofEnabled = enabled;
    this.material.uniforms.uDofEnabled.value = enabled ? 1.0 : 0.0;
  }

  // Lock the render scale to a fixed quality, or hand it back to the adaptive governor.
  public setQualityMode(mode: QualityMode): void {
    this.qualityMode = mode;
    if (mode === 'max') {
      this.perfScale = this.perfSteps[0]; // 1.0
    } else if (mode === 'performance') {
      this.perfScale = this.perfSteps[this.perfSteps.length - 1]; // 0.55, god-rays off
    }
    // 'auto' resumes adapting from the current scale
    this.applyPerfScale();
  }

  public getQualityMode(): QualityMode {
    return this.qualityMode;
  }

  public setExpansionTarget(value: number): void {
    this.expansionTarget = Math.min(2.5, Math.max(0.28, value));
  }

  public setHueShift(degrees: number): void {
    this.hueShiftTarget = ((degrees % 360) + 360) % 360;
  }

  public addHueDelta(deltaDegrees: number): number {
    this.hueShiftTarget = (((this.hueShiftTarget + deltaDegrees) % 360) + 360) % 360;
    return this.hueShiftTarget;
  }

  public getHueShift(): number {
    return this.hueShiftTarget;
  }

  public setHandInteraction(opts: {
    active: boolean;
    ndcX: number;
    ndcY: number;
    rotX: number;
    rotY: number;
    pinching: boolean;
  }): void {
    this.handControlled = opts.active;
    this.handActiveTarget = opts.active ? 1.0 : 0.0;
    this.pinchTarget = opts.pinching ? 1.0 : 0.0;

    if (opts.active) {
      this.handRotTargetX = opts.rotX;
      this.handRotTargetY = opts.rotY;
      this.handPosTarget.set(opts.ndcX * 4.4, opts.ndcY * 3.1, 1.0);
    }
  }

  public triggerBurst(): void {
    this.burstTimer = 0.001;
  }

  // Return the current composited frame as a PNG data URL (preserved buffer).
  public captureFrame(): string {
    // Render one fresh frame through the active path so we grab the final image
    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  public getTemplateId(): TemplateId {
    return this.currentTemplate;
  }

  public getPalette(): ColorPalette {
    return this.currentPalette;
  }

  private handleResize = (): void => {
    if (this.isDisposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyPerfScale();
  };

  // Re-apply the current render-resolution scale to the renderer + post pipeline.
  // The god-rays pass (our heaviest full-screen pass) is disabled at deep downscale.
  // composer.setSize() also resizes every pass (bloom, god-rays, cinema) at the
  // physical resolution, so we only drive the renderer + composer here.
  private applyPerfScale(): void {
    const pr = Math.max(0.5, this.basePixelRatio * this.perfScale);
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(width, height);
    this.godRaysPass.enabled = this.perfScale > 0.7;
    if (this.material) this.material.uniforms.uAspect.value = width / height;
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.isDisposed) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    // ---- Adaptive quality governor: hold a smooth frame rate -------------------
    // Track an EMA of frame time; every ~1.5s (after a warm-up) step the render
    // resolution down if we're consistently slow, or back up if we have headroom.
    // Hysteresis (26ms down / 15.5ms up) prevents oscillation.
    this.perfTotalFrames++;
    this.emaFrameMs += (dt * 1000 - this.emaFrameMs) * 0.06;
    this.perfCheckTimer += dt;
    if (
      this.qualityMode === 'auto' &&
      this.perfTotalFrames > 300 &&
      this.perfCheckTimer >= 1.5
    ) {
      this.perfCheckTimer = 0;
      const idx = this.perfSteps.indexOf(this.perfScale);
      if (this.emaFrameMs > 26 && idx < this.perfSteps.length - 1) {
        this.perfScale = this.perfSteps[idx + 1];
        this.applyPerfScale();
      } else if (this.emaFrameMs < 15.5 && idx > 0) {
        this.perfScale = this.perfSteps[idx - 1];
        this.applyPerfScale();
      }
    }

    const uniforms = this.material.uniforms;
    uniforms.uTime.value = this.elapsedTime;
    this.nebulaMat.uniforms.uTime.value = this.elapsedTime;
    this.cinemaPass.uniforms.uTime.value = this.elapsedTime;

    // Track focal distance dynamically so camera zoom keeps subject razor-sharp
    uniforms.uFocalDistance.value = this.camera.position.distanceTo(this.controls.target);

    if (this.morphProgress < 1.0) {
      this.morphProgress = Math.min(1.0, this.morphProgress + dt * this.morphSpeed);
      uniforms.uMorph.value = this.morphProgress;
    }

    const fwLerp = 1 - Math.exp(-dt * 4.2);
    uniforms.uFireworkMix.value += (this.fireworkMixTarget - uniforms.uFireworkMix.value) * fwLerp;

    const expLerp = 1 - Math.exp(-dt * 8.5);
    this.currentExpansion += (this.expansionTarget - this.currentExpansion) * expLerp;
    uniforms.uExpansion.value = this.currentExpansion;

    const colLerp = 1 - Math.exp(-dt * 6.0);
    (uniforms.uColorA.value as THREE.Color).lerp(this.targetColorA, colLerp);
    (uniforms.uColorB.value as THREE.Color).lerp(this.targetColorB, colLerp);
    (uniforms.uColorC.value as THREE.Color).lerp(this.targetColorC, colLerp);
    (this.nebulaMat.uniforms.uColorA.value as THREE.Color).copy(uniforms.uColorA.value as THREE.Color);
    (this.nebulaMat.uniforms.uColorC.value as THREE.Color).copy(uniforms.uColorC.value as THREE.Color);

    let hueDiff = this.hueShiftTarget - this.currentHueShift;
    if (hueDiff > 180) hueDiff -= 360;
    if (hueDiff < -180) hueDiff += 360;
    this.currentHueShift = (this.currentHueShift + hueDiff * (1 - Math.exp(-dt * 12)) + 360) % 360;
    uniforms.uHueShift.value = (this.currentHueShift * Math.PI) / 180;

    if (this.burstTimer > 0) {
      this.burstTimer += dt;
      if (this.burstTimer > 1.6) {
        this.burstTimer = -1.0;
      }
      uniforms.uBurstTime.value = this.burstTimer;
    } else {
      uniforms.uBurstTime.value = -1.0;
    }

    const handLerp = 1 - Math.exp(-dt * 10.0);
    uniforms.uHandActive.value += (this.handActiveTarget - uniforms.uHandActive.value) * handLerp;
    uniforms.uPinchStrength.value += (this.pinchTarget - uniforms.uPinchStrength.value) * handLerp;
    (uniforms.uHandPos.value as THREE.Vector3).lerp(this.handPosTarget, handLerp);

    const activeStrength = uniforms.uHandActive.value as number;
    const pinchStrength = uniforms.uPinchStrength.value as number;
    this.handRingMat.opacity = activeStrength * (0.34 + pinchStrength * 0.5);
    this.handCoreMat.opacity = activeStrength * (0.18 + pinchStrength * 0.45);
    this.handOrbGroup.position.copy(uniforms.uHandPos.value as THREE.Vector3);
    this.handOrbGroup.lookAt(this.camera.position);
    const orbScale = 1.0 - pinchStrength * 0.4 + Math.sin(this.elapsedTime * 5.0) * 0.06;
    this.handOrbGroup.scale.setScalar(orbScale);
    this.handRingMat.color.copy(uniforms.uColorB.value as THREE.Color);
    this.handCoreMat.color.copy(uniforms.uColorC.value as THREE.Color);

    const meta = getTemplateMeta(this.currentTemplate);
    const rotLerp = 1 - Math.exp(-dt * 5.5);
    if (this.handControlled) {
      this.mesh.rotation.x += (meta.tiltX + this.handRotTargetX - this.mesh.rotation.x) * rotLerp;
      this.mesh.rotation.y += (this.handRotTargetY - this.mesh.rotation.y) * rotLerp;
      this.mesh.rotation.z += (meta.tiltZ - this.mesh.rotation.z) * rotLerp;
    } else {
      this.mesh.rotation.x += (meta.tiltX - this.mesh.rotation.x) * rotLerp;
      this.mesh.rotation.z += (meta.tiltZ - this.mesh.rotation.z) * rotLerp;
      this.mesh.rotation.y += dt * (this.currentTemplate === 'saturn' || this.currentTemplate === 'galaxy' ? 0.22 : 0.16);
    }

    this.starField.rotation.y += dt * 0.008;
    this.starField.rotation.x += dt * 0.003;
    this.nebulaDome.rotation.y += dt * 0.004;

    this.controls.update();

    if (this.onFrameTelemetry) {
      this.onFrameTelemetry(this.currentExpansion, this.currentHueShift);
    }
  }

  private render(): void {
    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
    this.nebulaDome.geometry.dispose();
    this.nebulaMat.dispose();
    this.handOrbGroup.children.forEach((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    });
    this.handRingMat.dispose();
    this.handCoreMat.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
