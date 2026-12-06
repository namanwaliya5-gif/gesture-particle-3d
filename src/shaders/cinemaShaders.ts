import * as THREE from 'three';

export const NEBULA_DOME_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const NEBULA_DOME_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorC;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    // 3 octaves: visually indistinguishable from 4 in the sky at any density, cheaper on weak GPUs
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float up = dir.y;

    // ---- Deep-space base: faint cool blue toward the horizon, near-void at zenith ----
    vec3 deepVoid = mix(
      vec3(0.011, 0.016, 0.032),
      vec3(0.003, 0.005, 0.012),
      clamp(up * up + 0.55, 0.0, 1.0)
    );

    // ---- Milky Way galactic plane ----
    vec3 galacticDir = normalize(vec3(0.34, 0.40, -0.86));   // galactic center direction
    vec3 galacticNormal = normalize(vec3(-0.42, 0.90, 0.12)); // plane of the band
    float bandCoord = dot(dir, galacticNormal);
    float band = exp(-pow(abs(bandCoord), 2.2) * 3.2);

    // ---- Galactic core / bulge glow on the galactic-center direction ----
    float coreFacing = pow(max(dot(dir, galacticDir), 0.0), 6.0);
    float coreGlow = coreFacing * (0.55 + 0.45 * band);

    float n1 = fbm(dir * 2.6 + vec3(uTime * 0.006, 0.0, 0.0));
    float n2 = fbm(dir * 5.4 - vec3(0.0, uTime * 0.005, 0.0));

    // ---- Nebular gas wisps: warm H-II tints mixed with the live palette ----
    float wisp = band * n1 * n1 * (0.4 + 0.6 * n2);
    vec3 warmGas = mix(vec3(1.0, 0.52, 0.28), uColorA, 0.35);
    vec3 coolGas = mix(vec3(0.35, 0.55, 1.0), uColorC, 0.55);
    vec3 gasGlow = mix(coolGas, warmGas, coreFacing) * (wisp * 0.11 + coreGlow * 0.22);

    // ---- Dark dust lanes: filamentary fbm confined to the band occludes nebulosity ----
    float dustField = fbm(dir * 3.3 + vec3(41.0, 17.0, 9.0));
    float dust = band * smoothstep(0.52, 0.82, dustField) * (0.5 + 0.5 * n1);
    float dustDarken = 1.0 - dust * 0.62;

    // ---- Faint zodiacal light hugging the sunward band ----
    float zodiacal = band * exp(-abs(bandCoord - 0.12) * 2.4) * 0.045 * (0.6 + 0.4 * n2);
    vec3 zodiacalCol = vec3(1.0, 0.82, 0.55) * zodiacal;

    vec3 sky = deepVoid;
    sky += gasGlow * dustDarken;
    sky += zodiacalCol * dustDarken;
    sky *= (1.0 - dust * 0.5);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export const CinemaLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0018 },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.016 },
    uGradeStrength: { value: 0.55 }, // filmic lift/gamma/gain + split-toning intensity
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uGradeStrength;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233)) + fract(uTime) * 43.17) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist2 = dot(centered, centered);
      vec2 offset = centered * dist2 * uChromatic * 4.0;

      float r = texture2D(tDiffuse, vUv + offset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - offset).b;
      vec3 col = vec3(r, g, b);

      // ---- Filmic color grade (linear space, before OutputPass ACES) ----
      float lum = max(max(col.r, col.g), col.b);
      // Split-toning: cool shadows, warm highlights (subtle, energy-aware)
      vec3 shadowTint = vec3(0.90, 0.96, 1.10);
      vec3 highlightTint = vec3(1.08, 1.00, 0.93);
      float shadowMask = 1.0 - smoothstep(0.0, 0.35, lum);
      float highlightMask = smoothstep(0.35, 1.0, lum);
      col *= mix(vec3(1.0), shadowTint, shadowMask * uGradeStrength);
      col *= mix(vec3(1.0), highlightTint, highlightMask * uGradeStrength);
      // Gentle filmic S-curve for depth & contrast without crushing
      float s = uGradeStrength;
      col = col * (col + s * 0.12) / (1.0 + s * 0.12 * col);

      // Smooth optical lens vignette
      float vig = smoothstep(0.95, 0.18, dist2 * 1.45);
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Micro film grain eliminates dark cosmic sky banding; lighter on bright areas
      float grainGain = uGrain * (1.0 - smoothstep(0.5, 1.0, lum) * 0.6);
      float grain = (rand(vUv * 1024.0) - 0.5) * grainGain;
      col += grain;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

// ---- Volumetric god-rays / projected light shafts ----------------------------------
// Thresholds the HDR input to keep only luminous material (blooms, embers, cores),
// then integrates it along radial lines back toward the key light to fake light
// scattering through the particle cloud.
export const GodRaysShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunPosition: { value: new THREE.Vector2(0.66, 0.8) },
    uThreshold: { value: 0.52 },
    uDecay: { value: 0.94 },
    uDensity: { value: 0.1 },
    uShaftStrength: { value: 0.7 },
    uLightColor: { value: new THREE.Color(1.0, 0.86, 0.62) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunPosition;
    uniform float uThreshold;
    uniform float uDecay;
    uniform float uDensity;
    uniform float uShaftStrength;
    uniform vec3 uLightColor;
    varying vec2 vUv;

    // 12 taps: visually equivalent to 24 for soft shafts, but half the cost
    #define TAPS 12

    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);

      // Radial projected-light integration toward the sun
      vec2 deltaUV = vUv - uSunPosition;
      vec2 stepVec = deltaUV * (1.0 - uDensity) / float(TAPS);
      vec3 lightSum = vec3(0.0);
      vec2 sampleUV = vUv;
      float decay = 1.0;

      for (int i = 0; i < TAPS; i++) {
        sampleUV -= stepVec;
        vec3 s = texture2D(tDiffuse, sampleUV).rgb;
        float lum = max(max(s.r, s.g), s.b);
        // Only luminous material (blooms/embers) contributes to the shafts
        float contrib = max(lum - uThreshold, 0.0) * decay;
        lightSum += s * contrib;
        // Samples nearer the sun weigh less (shorter, softer shafts)
        decay *= uDecay;
      }

      lightSum /= float(TAPS);
      lightSum *= uShaftStrength;
      vec3 shafts = lightSum * uLightColor;

      // Soft angular falloff so shafts fade away from the light source direction
      float angFalloff = 1.0 - clamp(length(deltaUV) * 0.28, 0.0, 0.85);
      gl_FragColor = vec4(scene.rgb + shafts * angFalloff, 1.0);
    }
  `,
};
