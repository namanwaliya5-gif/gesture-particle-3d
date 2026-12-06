export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uMorphSpeed;
  uniform float uExpansion;
  uniform float uFireworkMix;
  uniform float uPointScale;
  uniform float uBurstTime;
  uniform vec3 uHandPos;
  uniform float uHandActive;
  uniform float uPinchStrength;
  uniform float uAspect;
  uniform float uFocalDistance;
  uniform float uDofEnabled;

  attribute vec3 aFromPos;
  attribute vec3 aTargetPos;
  attribute vec3 aFromNormal;
  attribute vec3 aTargetNormal;
  attribute float aColorMix;
  attribute float aTargetColorMix;
  attribute float aSize;
  attribute float aTargetSize;
  attribute float aMaterial;
  attribute float aTargetMaterial;
  attribute float aSeed;

  varying vec2 vUv;
  varying float vColorMix;
  varying float vAlpha;
  varying float vEnergy;
  varying float vMaterial;
  varying float vCoc;
  varying float vStretch;
  varying float vCooling;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vDepth;

  // Divergence-free 3D analytical curl turbulence for fluid-like eddies
  vec3 curlTurbulence(vec3 p, float t) {
    float f = 0.85;
    vec3 q = p * f;
    float s1 = sin(q.y * 1.7 + t * 0.85) + cos(q.z * 1.4 - t * 0.72);
    float s2 = sin(q.z * 1.6 + t * 0.92) + cos(q.x * 1.5 + t * 0.68);
    float s3 = sin(q.x * 1.8 - t * 0.79) + cos(q.y * 1.3 + t * 0.95);
    return vec3(s1, s2, s3) * 0.5;
  }

  vec4 evaluateParticle(
    float t,
    float morphVal,
    out vec3 outNormal,
    out float outColorMix,
    out float outSize,
    out float outMat,
    out float outEnergy,
    out float outCooling
  ) {
    float delay = aSeed * 0.28;
    float localMorph = clamp((morphVal - delay) / 0.72, 0.0, 1.0);
    float eased = localMorph * localMorph * (3.0 - 2.0 * localMorph);

    float arc = sin(eased * 3.14159265) * 0.48;
    vec3 morphedPos = mix(aFromPos, aTargetPos, eased);
    float swirlAngle = arc * (aSeed - 0.5) * 2.4;
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    morphedPos.xz = mat2(cs, -sn, sn, cs) * morphedPos.xz;

    vec3 nMix = mix(aFromNormal, aTargetNormal, eased);
    float nLen = length(nMix);
    outNormal = nLen > 0.001 ? nMix / nLen : vec3(0.0, 1.0, 0.0);
    outNormal.xz = mat2(cs, -sn, sn, cs) * outNormal.xz;

    outColorMix = mix(aColorMix, aTargetColorMix, eased);
    outSize = mix(aSize, aTargetSize, eased);
    outMat = mix(aMaterial, aTargetMaterial, eased);

    float fwAlpha = 1.0;
    outCooling = 0.0;

    if (uFireworkMix > 0.001) {
      float shellId = floor(aSeed * 7.0);
      float cycle = fract(t * 0.36 + shellId * 0.142857);
      vec3 shellOrigin = vec3(
        sin(shellId * 2.3) * 1.45,
        0.55 + cos(shellId * 1.7) * 0.72,
        cos(shellId * 3.1) * 1.15
      );
      vec3 burstVec = morphedPos - shellOrigin * 0.45;
      vec3 fwPos;

      if (cycle < 0.16) {
        float launchT = cycle / 0.16;
        float launchEase = 1.0 - pow(1.0 - launchT, 2.0);
        vec3 startGround = vec3(shellOrigin.x, -3.5, shellOrigin.z);
        fwPos = mix(startGround, shellOrigin, launchEase);
        fwPos += curlTurbulence(fwPos * 2.0, t * 4.0) * 0.04;
        fwAlpha = 0.65 + 0.35 * launchT;
        outCooling = 0.05;
      } else {
        float burstT = (cycle - 0.16) / 0.84;
        float drag = 1.0 - exp(-burstT * 3.8);
        float gravity = -1.9 * burstT * burstT;
        fwPos = shellOrigin * 0.45 + burstVec * drag * uExpansion;
        fwPos.y += gravity;
        fwPos += curlTurbulence(fwPos * 0.9, t * 1.4) * (0.06 * burstT);
        float strobe = 0.72 + 0.28 * sin(t * 24.0 + aSeed * 120.0);
        fwAlpha = smoothstep(1.0, 0.25, burstT) * strobe;
        outCooling = burstT;
      }
      morphedPos = mix(morphedPos * uExpansion, fwPos, uFireworkMix);
    } else {
      float breathe = 1.0 + sin(t * 1.55 + aSeed * 6.283) * 0.014;
      morphedPos *= uExpansion * breathe;
    }

    // Coherent curl turbulence increases gracefully when expanded
    float expandNoise = max(0.0, uExpansion - 1.12) * 0.34;
    float implodeJitter = max(0.0, 0.72 - uExpansion) * 0.14;
    vec3 turb = curlTurbulence(morphedPos, t);
    morphedPos += turb * (0.028 + expandNoise + implodeJitter);

    // Kinetic radial shockwave impulse
    float burstEnergy = 0.0;
    float localBurst = uBurstTime - (uTime - t);
    if (localBurst > 0.0 && localBurst < 1.6) {
      float waveRadius = localBurst * 5.4;
      float distFromCenter = length(morphedPos);
      float ring = exp(-pow((distFromCenter - waveRadius) * 1.35, 2.0));
      vec3 outDir = distFromCenter > 0.001 ? normalize(morphedPos) : vec3(0.0, 1.0, 0.0);
      morphedPos += outDir * ring * 0.92 * (1.0 - localBurst / 1.6);
      burstEnergy = ring * (1.0 - localBurst / 1.6);
    }

    // Interactive 3D Hand Gravitational Vortex
    float handEnergy = 0.0;
    if (uHandActive > 0.01) {
      vec3 toHand = uHandPos - morphedPos;
      float dist = length(toHand);
      float influence = exp(-dist * dist * 0.36) * uHandActive;
      vec3 tangent = normalize(cross(toHand + vec3(0.0001), vec3(0.0, 0.0, 1.0)));
      float pullSign = mix(-0.35, 0.75, uPinchStrength);
      morphedPos += toHand * influence * pullSign + tangent * influence * 0.45;
      handEnergy = influence;
    }

    outEnergy = clamp(burstEnergy + handEnergy * 0.85 + arc * 0.75, 0.0, 1.6);
    return vec4(morphedPos, mix(1.0, fwAlpha, uFireworkMix));
  }

  void main() {
    vUv = uv; // -1..1 on instanced quad

    vec3 normCur;
    float colMixCur;
    float sizeCur;
    float matCur;
    float energyCur;
    float coolCur;

    vec4 stateCur = evaluateParticle(
      uTime,
      uMorph,
      normCur,
      colMixCur,
      sizeCur,
      matCur,
      energyCur,
      coolCur
    );

    // Sample slightly in the past for true physical screen-space motion streaks
    float dtSample = 0.024;
    vec3 normPrev;
    float colPrev;
    float sizePrev;
    float matPrev;
    float energyPrev;
    float coolPrev;

    vec4 statePrev = evaluateParticle(
      uTime - dtSample,
      max(0.0, uMorph - dtSample * uMorphSpeed),
      normPrev,
      colPrev,
      sizePrev,
      matPrev,
      energyPrev,
      coolPrev
    );

    vec4 viewPos = modelViewMatrix * vec4(stateCur.xyz, 1.0);
    vec4 viewPrev = modelViewMatrix * vec4(statePrev.xyz, 1.0);

    vec4 clipCur = projectionMatrix * viewPos;
    vec4 clipPrev = projectionMatrix * viewPrev;

    float wCur = max(0.2, clipCur.w);
    float wPrev = max(0.2, clipPrev.w);
    vec2 ndcCur = clipCur.xy / wCur;
    vec2 ndcPrev = clipPrev.xy / wPrev;

    // Aspect-corrected screen motion delta
    vec2 velAspect = (ndcCur - ndcPrev) * vec2(uAspect, 1.0);
    float speed = length(velAspect);

    // Optical Depth-of-Field Circle of Confusion
    float viewDepth = max(0.45, -viewPos.z);
    float coc = uDofEnabled * clamp(abs(viewDepth - uFocalDistance) * 0.22, 0.0, 1.0);

    // Quad radius in view space (scales consistently with perspective)
    float energyBoost = 1.0 + energyCur * 0.75 + matCur * 0.2;
    float baseRadius = sizeCur * uPointScale * energyBoost * 0.022;
    float bokehRadius = baseRadius * (1.0 + coc * 2.8);

    // Velocity streak elongation (more dramatic on fast fireworks & shockwaves)
    float stretchFactor = 1.0 + clamp(speed * mix(16.0, 42.0, uFireworkMix), 0.0, 7.5) * (1.0 - coc * 0.55);

    // Right-handed screen-aligned basis inside view plane (+1 determinant preserves CCW winding)
    vec2 dir = speed > 0.00035 ? (velAspect / speed) : vec2(0.0, 1.0);
    vec2 perp = vec2(dir.y, -dir.x);

    // Offset quad slightly backward along motion trail so leading spark tip leads cleanly
    vec2 localQuad = (perp * (position.x * 2.0) + dir * (position.y * 2.0 * stretchFactor - (stretchFactor - 1.0) * 0.45)) * bokehRadius;
    viewPos.xy += localQuad;

    gl_Position = projectionMatrix * viewPos;

    vColorMix = colMixCur;
    vAlpha = stateCur.w;
    vEnergy = energyCur;
    vMaterial = matCur;
    vCoc = coc;
    vStretch = stretchFactor;
    vCooling = coolCur;
    vViewNormal = normalize(normalMatrix * normCur);
    vViewDir = normalize(-viewPos.xyz);
    vDepth = viewDepth;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uHueShift;
  uniform float uBrightness;
  uniform float uFireworkMix;
  uniform float uTime;
  uniform float uExpansion;
  uniform vec3 uLightDir;   // direction toward the key light (view space, normalized)
  uniform vec3 uFogColor;   // ambient sky color for aerial perspective
  uniform float uFogAmount;  // 0 disables depth scattering

  varying vec2 vUv;
  varying float vColorMix;
  varying float vAlpha;
  varying float vEnergy;
  varying float vMaterial;
  varying float vCoc;
  varying float vStretch;
  varying float vCooling;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vDepth;

  vec3 shiftHue(vec3 col, float hueRad) {
    const vec3 k = vec3(0.57735026919);
    float cosAngle = cos(hueRad);
    return col * cosAngle + cross(k, col) * sin(hueRad) + k * dot(k, col) * (1.0 - cosAngle);
  }

  // GGX / Trowbridge-Reitz microfacet normal distribution
  float D_GGX(float NdotH, float roughness) {
    float a = roughness * roughness;
    float a2 = a * a;
    float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * denom * denom);
  }

  // Schlick's Fresnel (energy-conserving, tintable for metals)
  vec3 F_Schlick(vec3 F0, float VdotH) {
    float f = pow(1.0 - VdotH, 5.0);
    return F0 + (vec3(1.0) - F0) * f;
  }

  void main() {
    // Convert UV [0..1] to centered [-1..1]
    vec2 p = vUv * 2.0 - 1.0;

    // For velocity-stretched sparks, taper the comet tail smoothly from front (+Y) to tail (-Y)
    float tailTaper = 1.0;
    if (vStretch > 1.25) {
      float tailPos = clamp((p.y + 1.0) * 0.5, 0.0, 1.0); // 0=tail, 1=head
      tailTaper = mix(0.28, 1.0, pow(tailPos, 0.75));
      p.x /= tailTaper;
    }

    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float r = sqrt(r2);

    // 1. Optical Depth-of-Field Bokeh Profile vs Sharp Airy Disc
    float sharpCore = exp(-r2 * 14.0);
    float sharpBody = smoothstep(1.0, 0.15, r);
    // Real optical lens bokeh has a soft center and slight luminous outer spherical-aberration ring
    float bokehDisc = smoothstep(1.0, 0.72, r) * (0.62 + 0.45 * smoothstep(0.45, 0.88, r));
    float shapeMask = mix(sharpBody, bokehDisc, vCoc);

    // Energy conservation when bokeh expands out of focus
    float cocEnergyScale = 1.0 / (1.0 + vCoc * vCoc * 3.8);

    // 2. Micro-sphere + Template Surface Normal Lighting
    float zMicro = sqrt(max(0.0, 1.0 - r2));
    vec3 microNorm = normalize(vec3(p.x, p.y, zMicro));
    // Sculpted matter uses macro surface normal strongly; glowing sparks stay spherical
    float macroWeight = mix(0.76, 0.25, vMaterial);
    vec3 N = normalize(mix(microNorm, vViewNormal + microNorm * 0.35, macroWeight));
    vec3 V = normalize(vViewDir);

    // Key light direction shared with the volumetric god-ray pass for physical coherence
    vec3 L = normalize(uLightDir);
    // Cool rim bounce from the opposite side, slightly below the horizon
    vec3 rimDir = normalize(vec3(-L.x, -0.18, -L.z));

    // Wrap diffuse for subsurface petals/crystal; crisp terminator for dense bodies
    float ndl = dot(N, L);
    float wrap = mix(0.45, 0.15, vMaterial);
    float diffuse = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);

    // Light-wrap: softly spill key light around the silhouette so 3D form reads at glancing angles
    float lightWrap = pow(0.5 + 0.5 * ndl, 1.6) * (0.55 + 0.45 * vMaterial);

    // Specular half-vector + GGX microfacet inputs (albedo-tinted F0 term resolved after palette color)
    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0);
    float VdotH = max(dot(V, H), 0.0);
    float NdotV = max(dot(N, V), 0.0);

    // Subsurface forward-scattering translucency & Fresnel rim highlight
    float fresnel = pow(1.0 - NdotV, 2.6);
    float backScatter = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * (1.0 - vMaterial * 0.7);
    float rimLight = clamp(dot(N, rimDir) * 0.5 + 0.5, 0.0, 1.0) * fresnel;

    // 3. Base 3-stop palette color + live hue shift
    float t = clamp(vColorMix, 0.0, 1.0);
    vec3 baseCol = t < 0.5
      ? mix(uColorA, uColorB, t * 2.0)
      : mix(uColorB, uColorC, (t - 0.5) * 2.0);
    vec3 paletteCol = clamp(shiftHue(baseCol, uHueShift), 0.0, 1.3);

    // Blackbody temperature curve during Fireworks mode (white flash -> palette -> amber charcoal)
    if (uFireworkMix > 0.01) {
      vec3 flashWhite = vec3(1.0, 0.96, 0.88);
      vec3 coolEmber = vec3(1.0, 0.32, 0.06);
      vec3 fwTint = mix(flashWhite, paletteCol, smoothstep(0.04, 0.28, vCooling));
      fwTint = mix(fwTint, coolEmber, smoothstep(0.55, 0.96, vCooling));
      paletteCol = mix(paletteCol, fwTint, uFireworkMix);
    }

    // Microfacet GGX specular with albedo-tinted Schlick Fresnel
    // (metals reflect colored light, dielectrics hold a ~3.5% white F0)
    float roughness = mix(0.62, 0.10, vMaterial);
    float D = D_GGX(NdotH, roughness);
    vec3 F0 = mix(vec3(0.035), paletteCol, vMaterial);
    vec3 F = F_Schlick(F0, VdotH);
    vec3 spec = vec3(D * mix(0.35, 1.5, vMaterial)) * F;

    // 4. Optional subtle 4-point cinema lens starburst on bright in-focus hero sparks
    float starFlare = 0.0;
    if (vMaterial > 0.72 && vCoc < 0.35 && vStretch < 1.6) {
      float spikeH = exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 3.0);
      float spikeV = exp(-abs(p.x) * 14.0) * exp(-abs(p.y) * 3.0);
      starFlare = (spikeH + spikeV) * (1.0 - vCoc * 2.8) * 0.45;
    }

    // Shadow ambient keeps unlit side deep & jewel-toned; light-wrap gently lifts it
    vec3 shadowCol = paletteCol * vec3(0.075, 0.09, 0.145);
    vec3 litSurface = shadowCol
      + paletteCol * diffuse * 0.9
      + paletteCol * lightWrap * 0.22
      + paletteCol * (backScatter * 0.55 + rimLight * 0.42);

    // High-energy HDR emissive radiance (drives selective UnrealBloomPass!)
    float hotEmissive = vMaterial * vMaterial * 0.72 + vEnergy * 0.85;
    float sparkCore = sharpCore * (1.0 - vCoc * 0.75) * (0.45 + vMaterial * 0.95);
    vec3 emissive = paletteCol * (hotEmissive * shapeMask + starFlare)
      + spec * shapeMask
      + mix(paletteCol, vec3(1.0, 0.98, 0.95), 0.72) * sparkCore * 0.85;

    // Implosion heat boost when tightly compressed (< 0.65x)
    float heatBoost = max(0.0, 0.7 - uExpansion) * 0.65;
    emissive += paletteCol * heatBoost * sharpCore;

    // Premultiplied alpha composite: shaded matter occludes softly while HDR light blooms cleanly
    float matterOpacity = mix(0.42, 0.14, vMaterial) * shapeMask * cocEnergyScale * vAlpha * tailTaper;
    vec3 finalRgb = (litSurface * matterOpacity + emissive * shapeMask * cocEnergyScale * vAlpha * tailTaper) * uBrightness;

    // Aerial perspective: depth-based scattering toward the ambient sky gives the cloud a
    // real sense of volume — the far side of the form recedes coolly into the haze.
    float fog = 1.0 - exp(-pow(uFogAmount * vDepth, 2.0));
    finalRgb = mix(finalRgb, finalRgb * vec3(0.72, 0.83, 1.08) + uFogColor * 0.06, fog);
    finalRgb *= (1.0 - fog * 0.5);

    gl_FragColor = vec4(finalRgb, clamp(matterOpacity, 0.0, 0.88));
  }
`;
