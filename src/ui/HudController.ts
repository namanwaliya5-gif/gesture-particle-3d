import { COLOR_PALETTES } from '../palettes';
import { TEMPLATES, getTemplateMeta } from '../templates';
import {
  ColorPalette,
  DensityPreset,
  GestureFrameOutput,
  GestureKind,
  TemplateId,
} from '../types';
import { ParticleEngine, QualityMode } from '../engine/ParticleEngine';
import { HandTracker, TrackerState } from '../vision/HandTracker';
import { SoundEngine } from '../audio/SoundEngine';

const DENSITY_OPTIONS: DensityPreset[] = [8000, 18000, 32000];

const QUALITY_MODES: QualityMode[] = ['auto', 'max', 'performance'];
const QUALITY_LABELS: Record<QualityMode, string> = {
  auto: 'Quality: Auto',
  max: 'Quality: Max',
  performance: 'Quality: Performance',
};

const GESTURE_LABELS: Record<GestureKind, string> = {
  none: 'Hand Detected',
  open_palm: 'Open Palm (Expand)',
  fist: 'Closed Fist (Implode)',
  pinch: 'Pinch (Color Control)',
  peace: 'Peace Sign (Next Shape)',
  three_fingers: '3 Fingers (Prev Shape)',
  pointing: 'Pointing (Steer)',
};

export class HudController {
  private engine: ParticleEngine;
  private tracker: HandTracker;

  private templateIndex = 0;
  private paletteIndex = 0;
  private densityIndex = 1; // 18,000
  private qualityIndex = 0; // auto
  private bloomEnabled = true;
  private dofEnabled = true;
  private hudHidden = false;
  private toastTimer: number | null = null;

  // DOM references
  private appEl = document.getElementById('app')!;
  private templateStripEl = document.getElementById('template-strip')!;
  private paletteStripEl = document.getElementById('palette-strip')!;
  private activeTemplateBadgeEl = document.getElementById('active-template-badge')!;
  private activePaletteDotEl = document.getElementById('active-palette-dot')!;
  private activePaletteNameEl = document.getElementById('active-palette-name')!;

  private btnCamera = document.getElementById('btn-camera') as HTMLButtonElement;
  private cameraBtnLabel = document.getElementById('camera-btn-label')!;
  private btnEnableCameraInline = document.getElementById('btn-enable-camera-inline') as HTMLButtonElement;
  private btnBloom = document.getElementById('btn-bloom') as HTMLButtonElement;
  private btnDof = document.getElementById('btn-dof') as HTMLButtonElement;
  private btnDensity = document.getElementById('btn-density') as HTMLButtonElement;
  private btnQuality = document.getElementById('btn-quality') as HTMLButtonElement;
  private btnGuide = document.getElementById('btn-guide') as HTMLButtonElement;
  private btnCloseGuide = document.getElementById('btn-close-guide') as HTMLButtonElement;
  private btnHideHud = document.getElementById('btn-hide-hud') as HTMLButtonElement;
  private btnShowHud = document.getElementById('btn-show-hud') as HTMLButtonElement;
  private btnBurst = document.getElementById('btn-burst') as HTMLButtonElement;
  private btnCapture = document.getElementById('btn-capture') as HTMLButtonElement;
  private btnSound = document.getElementById('btn-sound') as HTMLButtonElement;

  private sound = new SoundEngine();

  private gestureGuideEl = document.getElementById('gesture-guide')!;
  private toastEl = document.getElementById('hud-toast')!;

  private cameraPlaceholderEl = document.getElementById('camera-placeholder')!;
  private cameraPlaceholderMsgEl = document.getElementById('camera-placeholder-msg')!;
  private liveIndicatorEl = document.getElementById('live-indicator')!;
  private trackerStatusTextEl = document.getElementById('tracker-status-text')!;
  private handsCountEl = document.getElementById('hands-count')!;
  private detectedGestureLabelEl = document.getElementById('detected-gesture-label')!;
  private expansionMeterEl = document.getElementById('expansion-meter')!;
  private expansionValueEl = document.getElementById('expansion-value')!;
  private hueThumbEl = document.getElementById('hue-thumb')!;
  private hueValueEl = document.getElementById('hue-value')!;
  private sliderExpansion = document.getElementById('slider-expansion') as HTMLInputElement;
  private sliderHue = document.getElementById('slider-hue') as HTMLInputElement;

  private holdBadgeEl = document.getElementById('gesture-hold-badge')!;
  private holdRingFgEl = document.getElementById('hold-ring-fg') as unknown as SVGCircleElement;
  private holdGestureLabelEl = document.getElementById('hold-gesture-label')!;

  private templateButtons = new Map<TemplateId, HTMLButtonElement>();
  private paletteButtons = new Map<string, HTMLButtonElement>();

  constructor(engine: ParticleEngine, tracker: HandTracker) {
    this.engine = engine;
    this.tracker = tracker;
    this.buildTemplateDock();
    this.buildPaletteDock();
    this.bindEvents();
    this.syncActiveBadges();
  }

  private buildTemplateDock(): void {
    this.templateStripEl.innerHTML = '';
    for (let i = 0; i < TEMPLATES.length; i++) {
      const tpl = TEMPLATES[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `template-btn${i === this.templateIndex ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(i === this.templateIndex));
      btn.title = `${tpl.description} (Key ${tpl.keyHint})`;
      btn.innerHTML = `<span class="t-icon">${tpl.icon}</span><span>${tpl.name}</span><span class="t-key">${tpl.keyHint}</span>`;
      btn.addEventListener('click', () => this.selectTemplateByIndex(i));
      this.templateStripEl.appendChild(btn);
      this.templateButtons.set(tpl.id, btn);
    }
  }

  private buildPaletteDock(): void {
    this.paletteStripEl.innerHTML = '';
    for (let i = 0; i < COLOR_PALETTES.length; i++) {
      const pal = COLOR_PALETTES[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `palette-swatch${i === this.paletteIndex ? ' active' : ''}`;
      btn.title = `${pal.name} (Press C to cycle)`;
      btn.setAttribute('aria-label', `Select ${pal.name} palette`);
      btn.style.background = `linear-gradient(135deg, ${pal.colorA}, ${pal.colorB}, ${pal.colorC})`;
      btn.addEventListener('click', () => this.selectPaletteByIndex(i));
      this.paletteStripEl.appendChild(btn);
      this.paletteButtons.set(pal.id, btn);
    }
  }

  private bindEvents(): void {
    const toggleCamera = () => {
      if (this.tracker.isRunning()) {
        this.tracker.stop();
        this.engine.setHandInteraction({
          active: false,
          ndcX: 0,
          ndcY: 0,
          rotX: 0,
          rotY: 0,
          pinching: false,
        });
      } else {
        void this.tracker.start();
      }
    };

    this.btnCamera.addEventListener('click', toggleCamera);
    this.btnEnableCameraInline.addEventListener('click', () => {
      void this.tracker.start();
    });

    this.btnBloom.addEventListener('click', () => {
      this.bloomEnabled = !this.bloomEnabled;
      this.engine.setBloomEnabled(this.bloomEnabled);
      this.btnBloom.classList.toggle('active', this.bloomEnabled);
      this.btnBloom.textContent = `Cinema FX: ${this.bloomEnabled ? 'On' : 'Off'}`;
    });

    this.btnDof.addEventListener('click', () => {
      this.dofEnabled = !this.dofEnabled;
      this.engine.setDofEnabled(this.dofEnabled);
      this.btnDof.classList.toggle('active', this.dofEnabled);
      this.btnDof.textContent = `DOF: ${this.dofEnabled ? 'On' : 'Off'}`;
    });

    this.btnDensity.addEventListener('click', () => {
      this.densityIndex = (this.densityIndex + 1) % DENSITY_OPTIONS.length;
      const density = DENSITY_OPTIONS[this.densityIndex];
      this.engine.setDensity(density);
      this.btnDensity.textContent = `${density / 1000}K pts`;
      this.showToast(`Particle Density: ${density.toLocaleString()} points`);
    });

    this.btnQuality.addEventListener('click', () => this.cycleQuality());

    this.btnGuide.addEventListener('click', () => {
      this.gestureGuideEl.classList.toggle('hidden');
    });

    this.btnCloseGuide.addEventListener('click', () => {
      this.gestureGuideEl.classList.add('hidden');
    });

    const toggleHud = () => {
      this.hudHidden = !this.hudHidden;
      this.appEl.classList.toggle('hud-hidden', this.hudHidden);
      this.btnShowHud.classList.toggle('hidden', !this.hudHidden);
    };
    this.btnHideHud.addEventListener('click', toggleHud);
    this.btnShowHud.addEventListener('click', toggleHud);

    this.btnBurst.addEventListener('click', () => {
      this.engine.triggerBurst();
      this.sound.playBurst();
      this.showToast('Kinetic Pulse!');
    });

    this.btnCapture.addEventListener('click', () => this.capturePhoto());

    this.btnSound.addEventListener('click', () => this.toggleSound());

    this.sliderExpansion.addEventListener('input', () => {
      const val = parseFloat(this.sliderExpansion.value);
      this.engine.setExpansionTarget(val);
    });

    this.sliderHue.addEventListener('input', () => {
      const val = parseFloat(this.sliderHue.value);
      this.engine.setHueShift(val);
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= TEMPLATES.length) {
        this.selectTemplateByIndex(num - 1);
        return;
      }
      switch (e.key.toLowerCase()) {
        case 'c':
          this.cyclePalette();
          break;
        case ' ':
          e.preventDefault();
          this.engine.triggerBurst();
          this.sound.playBurst();
          break;
        case 'b':
          this.btnBloom.click();
          break;
        case 'd':
          this.btnDof.click();
          break;
        case 'q':
          this.cycleQuality();
          break;
        case 'p':
          this.capturePhoto();
          break;
        case 'm':
          this.toggleSound();
          break;
        case 'h':
          toggleHud();
          break;
        case '?':
          this.gestureGuideEl.classList.toggle('hidden');
          break;
        case 'arrowright':
          this.nextTemplate();
          break;
        case 'arrowleft':
          this.prevTemplate();
          break;
      }
    });
  }

  public selectTemplateByIndex(idx: number): void {
    const normalized = ((idx % TEMPLATES.length) + TEMPLATES.length) % TEMPLATES.length;
    this.templateIndex = normalized;
    const tpl = TEMPLATES[normalized];
    this.engine.setTemplate(tpl.id);

    for (const [id, btn] of this.templateButtons) {
      const active = id === tpl.id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      }
    }

    this.syncActiveBadges();
    this.showToast(`${tpl.icon} ${tpl.name}`);
  }

  public nextTemplate(): void {
    this.selectTemplateByIndex(this.templateIndex + 1);
  }

  public prevTemplate(): void {
    this.selectTemplateByIndex(this.templateIndex - 1);
  }

  public selectPaletteByIndex(idx: number): void {
    const normalized = ((idx % COLOR_PALETTES.length) + COLOR_PALETTES.length) % COLOR_PALETTES.length;
    this.paletteIndex = normalized;
    const pal: ColorPalette = COLOR_PALETTES[normalized];
    this.engine.setPalette(pal);

    for (const [id, btn] of this.paletteButtons) {
      btn.classList.toggle('active', id === pal.id);
    }
    this.syncActiveBadges();
    this.showToast(`Palette: ${pal.name}`);
  }

  public cyclePalette(): void {
    this.selectPaletteByIndex(this.paletteIndex + 1);
  }

  // Cycle Auto -> Max -> Performance. Auto hands render scaling back to the governor.
  public cycleQuality(): void {
    this.qualityIndex = (this.qualityIndex + 1) % QUALITY_MODES.length;
    const mode = QUALITY_MODES[this.qualityIndex];
    this.engine.setQualityMode(mode);
    this.btnQuality.textContent = QUALITY_LABELS[mode];
    this.showToast(
      mode === 'auto'
        ? 'Quality: Auto (adapts to your GPU)'
        : mode === 'max'
          ? 'Quality: Max (sharpest, no downscale)'
          : 'Quality: Performance (smoothest, god-rays off)'
    );
  }

  // Grab the current composited frame and download it as a PNG.
  public capturePhoto(): void {
    const dataUrl = this.engine.captureFrame();
    const link = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    link.download = `aetheris-${stamp}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.showToast('📸 Snapshot saved!');
  }

  public toggleSound(): void {
    const on = !this.sound.isEnabled();
    this.sound.setEnabled(on);
    this.btnSound.textContent = `Sound: ${on ? 'On' : 'Off'}`;
    this.btnSound.classList.toggle('active', on);
    if (on) this.sound.unlock(); // resume on this user gesture
    this.showToast(on ? '🔊 Burst sound on' : '🔇 Burst sound muted');
  }

  private syncActiveBadges(): void {
    const tpl = getTemplateMeta(TEMPLATES[this.templateIndex].id);
    const pal = COLOR_PALETTES[this.paletteIndex];
    this.activeTemplateBadgeEl.textContent = `${tpl.icon} ${tpl.name}`;
    this.activePaletteNameEl.textContent = pal.name;
    this.activePaletteDotEl.style.background = pal.colorA;
    this.activePaletteDotEl.style.color = pal.colorB;
  }

  public handleTrackerStatus(state: TrackerState, message: string): void {
    this.trackerStatusTextEl.textContent =
      state === 'active'
        ? 'Tracking Active'
        : state === 'loading'
          ? 'Loading Model...'
          : 'Camera Standby';

    this.liveIndicatorEl.classList.remove('active', 'loading');
    if (state === 'active') {
      this.liveIndicatorEl.classList.add('active');
      this.cameraPlaceholderEl.classList.add('hidden');
      this.btnCamera.classList.add('is-live');
      this.cameraBtnLabel.textContent = 'Stop Camera';
    } else if (state === 'loading') {
      this.liveIndicatorEl.classList.add('loading');
      this.cameraPlaceholderEl.classList.remove('hidden');
      this.cameraPlaceholderMsgEl.textContent = message;
      this.btnEnableCameraInline.disabled = true;
    } else {
      this.cameraPlaceholderEl.classList.remove('hidden');
      this.cameraPlaceholderMsgEl.textContent = message;
      this.btnEnableCameraInline.disabled = false;
      this.btnCamera.classList.remove('is-live');
      this.cameraBtnLabel.textContent = 'Enable Camera';
      this.handsCountEl.textContent = '0 hands';
      this.detectedGestureLabelEl.textContent = 'Mouse / Auto';
      this.holdBadgeEl.classList.add('hidden');
    }
  }

  public handleGestureFrame(frame: GestureFrameOutput): void {
    this.handsCountEl.textContent = `${frame.handCount} ${frame.handCount === 1 ? 'hand' : 'hands'}`;

    if (frame.handCount === 0) {
      this.detectedGestureLabelEl.textContent = 'Show Hand to Cam';
      this.holdBadgeEl.classList.add('hidden');
      this.engine.setHandInteraction({
        active: false,
        ndcX: 0,
        ndcY: 0,
        rotX: 0,
        rotY: 0,
        pinching: false,
      });
      return;
    }

    this.detectedGestureLabelEl.textContent =
      frame.handCount >= 2
        ? '2-Hand Zoom & Steer'
        : GESTURE_LABELS[frame.primaryGesture];

    // Update particle physics & hand halo
    this.engine.setExpansionTarget(frame.expansionTarget);
    this.engine.setHandInteraction({
      active: frame.handCursorNDC.active,
      ndcX: frame.handCursorNDC.x,
      ndcY: frame.handCursorNDC.y,
      rotX: frame.rotationTargetX,
      rotY: frame.rotationTargetY,
      pinching: frame.isPinching,
    });

    if (Math.abs(frame.hueDeltaDegrees) > 0.01) {
      this.engine.addHueDelta(frame.hueDeltaDegrees);
    }

    // Hold-to-confirm SVG progress ring
    if (frame.holdGesture && frame.holdProgress > 0) {
      this.holdBadgeEl.classList.remove('hidden');
      this.holdGestureLabelEl.textContent =
        frame.holdGesture === 'peace' ? '✌️' : '🤟';
      const circumference = 2 * Math.PI * 18; // ~113.1
      this.holdRingFgEl.style.strokeDashoffset = String(
        circumference * (1 - frame.holdProgress)
      );
    } else {
      this.holdBadgeEl.classList.add('hidden');
    }

    // Discrete triggered actions
    switch (frame.triggeredAction) {
      case 'next_template':
        this.nextTemplate();
        break;
      case 'prev_template':
        this.prevTemplate();
        break;
      case 'cycle_palette':
        this.cyclePalette();
        break;
      case 'shockwave':
        this.engine.triggerBurst();
        this.sound.playBurst();
        this.showToast('⚡ Palm Shockwave!');
        break;
    }
  }

  public updateTelemetry(expansion: number, hueDeg: number): void {
    const expPct = Math.min(100, Math.max(0, ((expansion - 0.3) / (2.4 - 0.3)) * 100));
    this.expansionMeterEl.style.width = `${expPct.toFixed(1)}%`;
    this.expansionValueEl.textContent = `${expansion.toFixed(2)}x`;
    this.sliderExpansion.value = expansion.toFixed(2);

    const roundedHue = Math.round(((hueDeg % 360) + 360) % 360);
    this.hueThumbEl.style.left = `${(roundedHue / 360) * 100}%`;
    this.hueValueEl.textContent = `${roundedHue}°`;
    this.sliderHue.value = String(roundedHue);
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 1700);
  }
}
