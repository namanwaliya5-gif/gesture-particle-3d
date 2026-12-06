import { TemplateId, TemplateMeta } from './types';

export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'heart',
    name: 'Heart',
    icon: '♥',
    description: 'Sculpted crystalline 3D heart with translucent shell and glowing ember core',
    keyHint: '1',
    baseRadius: 3.1,
    tiltX: 0.06,
    tiltZ: 0,
  },
  {
    id: 'flower',
    name: 'Lotus',
    icon: '✿',
    description: 'Silky subsurface-lit 3D lotus petals with luminous pollen cloud',
    keyHint: '2',
    baseRadius: 3.4,
    tiltX: 0.48,
    tiltZ: 0.05,
  },
  {
    id: 'saturn',
    name: 'Saturn',
    icon: '🪐',
    description: 'Sunlit gas giant with shadowed atmospheric bands and glistening ice rings',
    keyHint: '3',
    baseRadius: 4.1,
    tiltX: 0.36,
    tiltZ: -0.24,
  },
  {
    id: 'fireworks',
    name: 'Fireworks',
    icon: '✺',
    description: 'Blackbody aerial shells with velocity-streaked sparks and gravity drag',
    keyHint: '4',
    baseRadius: 4.2,
    tiltX: 0.05,
    tiltZ: 0,
    isFireworks: true,
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    icon: '✦',
    description: 'Sparse realistic spiral: faint bulge, thin exponential star disc, dust lanes & H-II knots',
    keyHint: '5',
    baseRadius: 4.2,
    tiltX: 0.68,
    tiltZ: 0.16,
  },
  {
    id: 'dna',
    name: 'DNA Helix',
    icon: '🧬',
    description: '3D shaded double helix backbones with luminous base-pair bridges',
    keyHint: '6',
    baseRadius: 3.6,
    tiltX: 0.15,
    tiltZ: -0.32,
  },
  {
    id: 'torusKnot',
    name: 'Torus Knot',
    icon: '∞',
    description: 'Metallic-glass (3, 5) harmonic ribbon knot with specular rim glints',
    keyHint: '7',
    baseRadius: 3.4,
    tiltX: 0.35,
    tiltZ: 0.12,
  },
  {
    id: 'quantum',
    name: 'Quantum',
    icon: '⚛',
    description: 'High-energy atomic core with tilted orbital rings and probability haze',
    keyHint: '8',
    baseRadius: 3.5,
    tiltX: 0.22,
    tiltZ: -0.1,
  },
  {
    id: 'blackhole',
    name: 'Black Hole',
    icon: '🕳️',
    description: 'Interstellar-style black hole: hot Doppler-beamed accretion disc & vertical photon ring',
    keyHint: '9',
    baseRadius: 3.4,
    tiltX: 0.55,
    tiltZ: 0.08,
  },
  {
    id: 'nebula',
    name: 'Nebula',
    icon: '🌫️',
    description: 'Volumetric gas cloud: puffy clumps, bright H-II knots, dark dust filaments & young stars',
    keyHint: '10',
    baseRadius: 4.6,
    tiltX: 0.35,
    tiltZ: 0.1,
  },
  {
    id: 'dragon',
    name: 'Dragon',
    icon: '🐉',
    description: 'Serpentine fire dragon with membrane wings, tapering spine, horns and a glowing head',
    keyHint: '11',
    baseRadius: 4.0,
    tiltX: 0.15,
    tiltZ: -0.15,
  },
];

export interface GeneratedTemplateBuffers {
  positions: Float32Array;
  normals: Float32Array;
  colorMix: Float32Array;
  sizes: Float32Array;
  material: Float32Array;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRandom(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function writeNormal(
  normals: Float32Array,
  idx: number,
  nx: number,
  ny: number,
  nz: number
): void {
  const len = Math.hypot(nx, ny, nz) || 1;
  normals[idx * 3] = nx / len;
  normals[idx * 3 + 1] = ny / len;
  normals[idx * 3 + 2] = nz / len;
}

function generateHeart(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const scale = 2.35;
  let i = 0;
  let guard = 0;
  const maxAttempts = count * 34;

  while (i < count && guard < maxAttempts) {
    guard++;
    const rRoll = rng();

    // 8% ambient orbiting ember sparks
    if (rRoll > 0.92) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const r = 2.65 + rng() * 1.45;
      const px = r * Math.sin(phi) * Math.cos(theta);
      const py = r * Math.cos(phi) * 0.9;
      const pz = r * Math.sin(phi) * Math.sin(theta) * 0.72;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
      writeNormal(normals, i, px, py, pz);
      colorMix[i] = 0.8 + rng() * 0.2;
      sizes[i] = 0.55 + rng() * 0.75;
      material[i] = 0.92;
      i++;
      continue;
    }

    const x = (rng() * 2 - 1) * 1.35;
    const y = -1.05 + rng() * 2.4;
    const z = (rng() * 2 - 1) * 0.85;

    const a = x * x + 2.25 * z * z + y * y - 1.0;
    const val = a * a * a - (x * x + 0.1125 * z * z) * (y * y * y);

    if (val <= 0) {
      if (val < -0.18 && rng() < 0.74) {
        continue;
      }
      positions[i * 3] = x * scale;
      positions[i * 3 + 1] = (y - 0.14) * scale;
      positions[i * 3 + 2] = z * scale;

      // Analytical surface normal from Taubin implicit gradient
      const a2 = a * a;
      const y2 = y * y;
      const y3 = y2 * y;
      const gx = 6 * x * a2 - 2 * x * y3;
      const gy = 6 * y * a2 - 3 * (x * x + 0.1125 * z * z) * y2;
      const gz = 13.5 * z * a2 - 0.225 * z * y3;
      writeNormal(normals, i, gx, gy, gz);

      const shellFactor = Math.min(1, Math.max(0, 1 + val * 3.0));
      const verticalFactor = (y + 1.0) * 0.4;
      colorMix[i] = Math.min(1, Math.max(0, 0.12 + shellFactor * 0.58 + verticalFactor * 0.3));
      sizes[i] = val > -0.06 ? 0.95 + rng() * 0.7 : 0.7 + rng() * 0.55;
      // Inner core glows fiercely; outer shell behaves like glossy crystalline ruby/glass
      material[i] = val < -0.1 ? 0.82 : 0.22 + shellFactor * 0.28;
      i++;
    }
  }

  while (i < count) {
    const t = rng() * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * 0.15;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.15;
    positions[i * 3] = hx;
    positions[i * 3 + 1] = hy;
    positions[i * 3 + 2] = (rng() - 0.5) * 0.6;
    writeNormal(normals, i, hx, hy, 0.5);
    colorMix[i] = 0.5;
    sizes[i] = 1.0;
    material[i] = 0.45;
    i++;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateFlower(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const pollenCount = Math.floor(count * 0.06);
  const stamenCount = Math.floor(count * 0.15);
  const petalTiers = [
    { petals: 6, length: 1.85, width: 0.72, lift: 1.45, spread: 0.42, share: 0.21 },
    { petals: 9, length: 2.65, width: 0.92, lift: 1.25, spread: 0.78, share: 0.28 },
    { petals: 13, length: 3.35, width: 1.08, lift: 0.82, spread: 1.15, share: 0.30 },
  ];

  let idx = 0;

  // Golden-angle Fibonacci stamen dome
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < stamenCount && idx < count; i++, idx++) {
    const frac = (i + 0.5) / stamenCount;
    const r = Math.sqrt(frac) * 0.85;
    const theta = i * goldenAngle;
    const domeY = Math.cos(frac * Math.PI * 0.5) * 0.65 - 0.25;
    const px = r * Math.cos(theta) + (rng() - 0.5) * 0.04;
    const py = domeY + (rng() - 0.5) * 0.06;
    const pz = r * Math.sin(theta) + (rng() - 0.5) * 0.04;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, Math.max(0.2, py + 0.5), pz);
    colorMix[idx] = 0.05 + frac * 0.2;
    sizes[idx] = 0.85 + rng() * 0.65;
    material[idx] = 0.78;
  }

  // Rising golden pollen cloud above center
  for (let i = 0; i < pollenCount && idx < count; i++, idx++) {
    const r = rng() * 1.45;
    const theta = rng() * Math.PI * 2;
    const y = 0.35 + rng() * 1.85;
    positions[idx * 3] = r * Math.cos(theta);
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = r * Math.sin(theta);
    writeNormal(normals, idx, Math.cos(theta), 0.7, Math.sin(theta));
    colorMix[idx] = 0.08 + rng() * 0.22;
    sizes[idx] = 0.55 + rng() * 0.65;
    material[idx] = 0.96;
  }

  // Cupped translucent lotus petals
  for (let t = 0; t < petalTiers.length; t++) {
    const tier = petalTiers[t];
    const tierParticles =
      t === petalTiers.length - 1 ? count - idx : Math.floor(count * tier.share);
    const tierPhase = t * 0.35;

    for (let j = 0; j < tierParticles && idx < count; j++, idx++) {
      const petalIdx = j % tier.petals;
      const baseAngle = (petalIdx / tier.petals) * Math.PI * 2 + tierPhase;

      const u = Math.pow(rng(), 0.82);
      const v =
        rng() < 0.35 ? (rng() < 0.5 ? -1 : 1) * (0.75 + rng() * 0.25) : rng() * 2 - 1;

      const halfWidth = Math.sin(Math.PI * Math.pow(u, 0.72)) * tier.width * 0.5;
      const localW = v * halfWidth;

      const radial = 0.38 + u * tier.length * (0.65 + 0.35 * tier.spread);
      const cupZ = (1 - v * v) * 0.22 * Math.sin(u * Math.PI);
      const height =
        Math.sin(u * Math.PI * 0.68) * tier.lift -
        Math.pow(u, 2.2) * (tier.spread * 0.45) +
        cupZ -
        0.55;

      const cosA = Math.cos(baseAngle);
      const sinA = Math.sin(baseAngle);

      const x = radial * cosA - localW * sinA;
      const z = radial * sinA + localW * cosA;

      positions[idx * 3] = x + (rng() - 0.5) * 0.02;
      positions[idx * 3 + 1] = height + (rng() - 0.5) * 0.02;
      positions[idx * 3 + 2] = z + (rng() - 0.5) * 0.02;

      // Approximate petal outward/upward cupped surface normal
      const slopeTilt = 0.45 + t * 0.22;
      const nx = cosA * slopeTilt - sinA * v * 0.4;
      const ny = 0.85 - u * 0.32;
      const nz = sinA * slopeTilt + cosA * v * 0.4;
      writeNormal(normals, idx, nx, ny, nz);

      // Subtle longitudinal petal vein texture
      const vein = 0.06 * Math.sin(v * 14.0);
      const edgeGlow = Math.abs(v) * 0.25;
      colorMix[idx] = Math.min(1, Math.max(0, 0.25 + u * 0.55 + edgeGlow + vein + t * 0.05));
      sizes[idx] = Math.abs(v) > 0.78 || u > 0.88 ? 1.05 + rng() * 0.55 : 0.72 + rng() * 0.45;
      material[idx] = Math.abs(v) > 0.82 || u > 0.9 ? 0.58 : 0.16 + u * 0.22;
    }
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateSaturn(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const planetCount = Math.floor(count * 0.38);
  const moonCount = Math.floor(count * 0.03);
  const ringCount = count - planetCount - moonCount;

  const planetRadius = 1.42;
  let idx = 0;

  // 1. Oblate banded gas giant core with true spherical shading
  for (let i = 0; i < planetCount; i++, idx++) {
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const r = planetRadius * (0.95 + rng() * 0.06);
    const px = r * sinPhi * Math.cos(theta);
    const py = r * u * 0.89;
    const pz = r * sinPhi * Math.sin(theta);

    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;

    writeNormal(normals, idx, px, py / (0.89 * 0.89), pz);

    const band = 0.5 + 0.5 * Math.sin(u * 14.0 + Math.sin(u * 5.0) * 0.6);
    colorMix[idx] = 0.04 + band * 0.34;
    sizes[idx] = 0.82 + rng() * 0.52;
    material[idx] = 0.12 + band * 0.14;
  }

  // 2. Multi-band icy ring system with Cassini division
  for (let i = 0; i < ringCount; i++, idx++) {
    const bandRoll = rng();
    let r: number;
    let ringColor: number;
    if (bandRoll < 0.14) {
      r = 1.82 + rng() * 0.34;
      ringColor = 0.45 + rng() * 0.12;
    } else if (bandRoll < 0.64) {
      r = 2.18 + rng() * 0.86;
      ringColor = 0.56 + ((r - 2.18) / 0.86) * 0.22;
    } else if (bandRoll < 0.66) {
      r = 3.04 + rng() * 0.22;
      ringColor = 0.78;
    } else {
      r = 3.26 + rng() * 0.82;
      ringColor = 0.75 + ((r - 3.26) / 0.82) * 0.25;
    }

    const angle = rng() * Math.PI * 2;
    const thickness = gaussianRandom(rng) * 0.025;
    const px = r * Math.cos(angle);
    const pz = r * Math.sin(angle);
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = thickness;
    positions[idx * 3 + 2] = pz;

    // Tumbling ice crystal normals biased vertically + radially
    writeNormal(
      normals,
      idx,
      Math.cos(angle) * 0.25 + (rng() - 0.5) * 0.4,
      thickness >= 0 ? 0.9 : -0.9,
      Math.sin(angle) * 0.25 + (rng() - 0.5) * 0.4
    );

    colorMix[idx] = Math.min(1, ringColor);
    sizes[idx] = bandRoll < 0.14 ? 0.52 + rng() * 0.4 : 0.68 + rng() * 0.65;
    material[idx] = rng() < 0.25 ? 0.68 : 0.42;
  }

  // 3. Two luminous shepherd moons (Titan & Enceladus)
  const moons = [
    { x: 3.4, y: 0.22, z: -2.4, r: 0.18, c: 0.95 },
    { x: -2.85, y: -0.14, z: 2.25, r: 0.12, c: 0.18 },
  ];
  for (let i = 0; i < moonCount && idx < count; i++, idx++) {
    const m = moons[i % moons.length];
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const rad = m.r * Math.cbrt(rng());
    const dx = rad * sinPhi * Math.cos(theta);
    const dy = rad * u;
    const dz = rad * sinPhi * Math.sin(theta);
    positions[idx * 3] = m.x + dx;
    positions[idx * 3 + 1] = m.y + dy;
    positions[idx * 3 + 2] = m.z + dz;
    writeNormal(normals, idx, dx, dy, dz);
    colorMix[idx] = m.c;
    sizes[idx] = 0.9 + rng() * 0.6;
    material[idx] = 0.32;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateFireworks(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const shellCount = 7;
  const shellCenters = [
    [0.0, 0.6, 0.0],
    [-2.0, 1.1, -0.6],
    [2.1, 0.9, 0.5],
    [-1.2, -0.4, 1.4],
    [1.4, -0.2, -1.3],
    [0.0, 1.5, -1.5],
    [-0.5, 0.2, -0.3],
  ];

  for (let i = 0; i < count; i++) {
    const shellIdx = i % shellCount;
    const [cx, cy, cz] = shellCenters[shellIdx];

    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));

    let burstRadius = 1.45 + rng() * 1.15;
    let dx: number;
    let dy: number;
    let dz: number;

    if (shellIdx % 3 === 1) {
      burstRadius = rng() < 0.5 ? 1.15 + rng() * 0.15 : 2.18 + rng() * 0.22;
      dx = sinPhi * Math.cos(theta) * burstRadius;
      dy = u * burstRadius;
      dz = sinPhi * Math.sin(theta) * burstRadius;
    } else if (shellIdx % 3 === 2) {
      const spokePhi = Math.round(Math.acos(u) * 6) / 6;
      const spokeTheta = Math.round(theta * 4) / 4;
      const radialT = 0.32 + rng() * 0.68;
      dx = Math.sin(spokePhi) * Math.cos(spokeTheta) * burstRadius * radialT;
      dy = Math.cos(spokePhi) * burstRadius * radialT;
      dz = Math.sin(spokePhi) * Math.sin(spokeTheta) * burstRadius * radialT;
    } else {
      dx = sinPhi * Math.cos(theta) * burstRadius;
      dy = u * burstRadius;
      dz = sinPhi * Math.sin(theta) * burstRadius;
    }

    positions[i * 3] = cx + dx;
    positions[i * 3 + 1] = cy + dy;
    positions[i * 3 + 2] = cz + dz;
    writeNormal(normals, i, dx, dy, dz);

    colorMix[i] = (shellIdx / shellCount + rng() * 0.2) % 1;
    sizes[i] = 0.78 + rng() * 0.95;
    material[i] = 0.86 + rng() * 0.14;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateGalaxy(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const arms = 4;
  const maxRadius = 4.2;
  // Sparse, realistic distribution: small faint bulge + thin exponential disk + sparse halo
  const coreCount = Math.floor(count * 0.07);
  const haloCount = Math.floor(count * 0.05);
  const diskEnd = count - haloCount;

  let idx = 0;
  // 1. Faint old bulge: sharply decaying falloff, dim warm stars — no blazing center
  for (let i = 0; i < coreCount; i++, idx++) {
    const r = 1.05 * Math.pow(rng(), 2.6);
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const px = r * sinPhi * Math.cos(theta);
    const py = r * u * 0.62;
    const pz = r * sinPhi * Math.sin(theta);
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py + 0.3, pz);
    colorMix[idx] = rng() * 0.14;
    sizes[idx] = 0.5 + rng() * 0.4;
    material[idx] = 0.42; // far less emissive than the old 0.86 core
  }

  // 2. Thin spiral disk: exponential surface density, distinct arms, sparse individual stars
  for (; idx < diskEnd; idx++) {
    const arm = idx % arms;
    // Exponential disk profile (inverse-transformed): most stars inner, thinning outward
    const u = rng();
    const radius = Math.min(maxRadius, -Math.log(Math.max(1e-4, 1 - u)) * 1.25 + 0.45);
    const spinAngle = radius * 1.55;
    const branchAngle = (arm / arms) * Math.PI * 2;

    const scatterScale = 0.09 + radius * 0.075;
    const randomX = gaussianRandom(rng) * scatterScale;
    const randomY =
      gaussianRandom(rng) * (0.05 + 0.08 * Math.exp(-radius * 0.4)) +
      (rng() < 0.5 ? -1 : 1) * Math.abs(gaussianRandom(rng)) * 0.015;
    const randomZ = gaussianRandom(rng) * scatterScale;

    const finalAngle = branchAngle + spinAngle;
    const px = Math.cos(finalAngle) * radius + randomX;
    const pz = Math.sin(finalAngle) * radius + randomZ;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = randomY;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px * 0.35, randomY >= 0 ? 0.85 : -0.85, pz * 0.35);

    // Stellar populations: mostly small dim old stars, rare bright young giants, dusty H-II knots
    const isYoungStar = rng() < 0.07;
    const isDustCloud = !isYoungStar && rng() < 0.13;
    colorMix[idx] = Math.min(
      1,
      0.1 + (radius / maxRadius) * 0.55 + (isYoungStar ? 0.35 : 0) + rng() * 0.05
    );
    sizes[idx] = isYoungStar
      ? 0.9 + rng() * 0.6
      : isDustCloud
        ? 1.0 + rng() * 0.55
        : 0.3 + rng() * 0.35; // small dim field stars → sparse, resolved look
    material[idx] = isYoungStar ? 0.8 : isDustCloud ? 0.12 : 0.34;
  }

  // 3. Sparse stellar halo: a few faint field stars far outside the disk
  for (; idx < count; idx++) {
    const r = 4.6 + rng() * 2.2;
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const px = r * sinPhi * Math.cos(theta) * 0.8;
    const py = r * u * 0.35;
    const pz = r * sinPhi * Math.sin(theta) * 0.8;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.3 + rng() * 0.3;
    sizes[idx] = 0.28 + rng() * 0.24;
    material[idx] = 0.16; // very dim — reads as distant faint stars, not nebulosity
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateDna(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const height = 6.4;
  const turns = 2.4;
  const radius = 1.35;
  const rungCount = 24;
  const strandParticles = Math.floor(count * 0.64);

  let idx = 0;
  for (let i = 0; i < strandParticles; i++, idx++) {
    const strand = i % 2;
    const t = rng();
    const y = (t - 0.5) * height;
    const angle = t * Math.PI * 2 * turns + strand * Math.PI;
    const tubeR = 0.06 + rng() * 0.1;
    const tubeA = rng() * Math.PI * 2;

    const nx = Math.cos(tubeA) * Math.cos(angle) * 0.7 + Math.cos(angle) * 0.3;
    const ny = Math.sin(tubeA);
    const nz = Math.cos(tubeA) * Math.sin(angle) * 0.7 + Math.sin(angle) * 0.3;

    positions[idx * 3] = Math.cos(angle) * radius + Math.cos(tubeA) * tubeR;
    positions[idx * 3 + 1] = y + (rng() - 0.5) * 0.04;
    positions[idx * 3 + 2] = Math.sin(angle) * radius + Math.sin(tubeA) * tubeR;
    writeNormal(normals, idx, nx, ny, nz);

    colorMix[idx] = strand === 0 ? 0.1 + rng() * 0.16 : 0.78 + rng() * 0.22;
    sizes[idx] = 0.88 + rng() * 0.52;
    material[idx] = 0.38;
  }

  for (; idx < count; idx++) {
    const rungIdx = idx % rungCount;
    const t = (rungIdx + 0.5) / rungCount;
    const y = (t - 0.5) * height;
    const angle = t * Math.PI * 2 * turns;

    const ax = Math.cos(angle) * radius;
    const az = Math.sin(angle) * radius;
    const bx = Math.cos(angle + Math.PI) * radius;
    const bz = Math.sin(angle + Math.PI) * radius;

    const lerp = rng();
    const px = ax + (bx - ax) * lerp + (rng() - 0.5) * 0.045;
    const py = y + (rng() - 0.5) * 0.045;
    const pz = az + (bz - az) * lerp + (rng() - 0.5) * 0.045;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, -Math.sin(angle), 0.75, Math.cos(angle));

    colorMix[idx] = 0.35 + lerp * 0.3;
    sizes[idx] = 0.68 + rng() * 0.45;
    material[idx] = 0.76;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateTorusKnot(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const p = 3;
  const q = 5;
  const majorR = 1.95;
  const minorR = 0.82;
  const tubeRadius = 0.34;
  const eps = 0.002;

  const evalKnot = (t: number): [number, number, number] => {
    const r = majorR + minorR * Math.cos(q * t);
    return [r * Math.cos(p * t), minorR * Math.sin(q * t) * 1.25, r * Math.sin(p * t)];
  };

  for (let i = 0; i < count; i++) {
    const t = rng() * Math.PI * 2;
    const [cx, cy, cz] = evalKnot(t);
    const [nx, ny, nz] = evalKnot(t + eps);

    let tx = nx - cx;
    let ty = ny - cy;
    let tz = nz - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    const upX = Math.abs(ty) < 0.9 ? 0 : 1;
    const upY = Math.abs(ty) < 0.9 ? 1 : 0;
    const upZ = 0;

    let bx = ty * upZ - tz * upY;
    let by = tz * upX - tx * upZ;
    let bz = tx * upY - ty * upX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    bz /= bLen;

    const nrmX = ty * bz - tz * by;
    const nrmY = tz * bx - tx * bz;
    const nrmZ = tx * by - ty * bx;

    const phi = rng() * Math.PI * 2;
    const rad = tubeRadius * (0.55 + 0.45 * Math.sqrt(rng()));

    const sNormX = Math.cos(phi) * bx + Math.sin(phi) * nrmX;
    const sNormY = Math.cos(phi) * by + Math.sin(phi) * nrmY;
    const sNormZ = Math.cos(phi) * bz + Math.sin(phi) * nrmZ;

    positions[i * 3] = cx + rad * sNormX;
    positions[i * 3 + 1] = cy + rad * sNormY;
    positions[i * 3 + 2] = cz + rad * sNormZ;
    writeNormal(normals, i, sNormX, sNormY, sNormZ);

    colorMix[i] = (t / (Math.PI * 2) + Math.sin(phi) * 0.1 + 1) % 1;
    sizes[i] = 0.74 + rng() * 0.56;
    material[i] = 0.44 + 0.25 * Math.abs(Math.sin(phi * 2.0));
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateQuantum(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const coreCount = Math.floor(count * 0.22);
  const orbitalCount = Math.floor(count * 0.56);
  const haloCount = count - coreCount - orbitalCount;

  let idx = 0;
  for (let i = 0; i < coreCount; i++, idx++) {
    const r = 0.72 * Math.pow(rng(), 0.42);
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const px = r * sinPhi * Math.cos(theta);
    const py = r * u;
    const pz = r * sinPhi * Math.sin(theta);
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.05 + (r / 0.72) * 0.18;
    sizes[idx] = 0.9 + rng() * 0.7;
    material[idx] = 0.92;
  }

  const ringTilts = [
    { rx: 0.45, rz: 0.0 },
    { rx: 0.45, rz: (Math.PI * 2) / 3 },
    { rx: 0.45, rz: (Math.PI * 4) / 3 },
  ];

  for (let i = 0; i < orbitalCount; i++, idx++) {
    const ring = ringTilts[i % 3];
    const t = rng() * Math.PI * 2;
    const rx = 2.95 + gaussianRandom(rng) * 0.07;
    const rz = 1.35 + gaussianRandom(rng) * 0.07;

    let x = rx * Math.cos(t);
    let y = gaussianRandom(rng) * 0.045;
    let z = rz * Math.sin(t);

    const cx = Math.cos(ring.rx);
    const sx = Math.sin(ring.rx);
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    y = y1;
    z = z1;

    const cz = Math.cos(ring.rz);
    const sz = Math.sin(ring.rz);
    const x2 = x * cz - y * sz;
    const y2 = x * sz + y * cz;

    positions[idx * 3] = x2;
    positions[idx * 3 + 1] = y2;
    positions[idx * 3 + 2] = z;
    writeNormal(normals, idx, x2, y2, z);

    colorMix[idx] = 0.35 + ((i % 3) / 3) * 0.45 + rng() * 0.1;
    sizes[idx] = 0.78 + rng() * 0.6;
    material[idx] = 0.68 + rng() * 0.25;
  }

  for (let i = 0; i < haloCount && idx < count; i++, idx++) {
    const r = 2.6 + rng() * 0.85;
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const px = r * sinPhi * Math.cos(theta);
    const py = r * u;
    const pz = r * sinPhi * Math.sin(theta);
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.75 + rng() * 0.25;
    sizes[idx] = 0.55 + rng() * 0.45;
    material[idx] = 0.28;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateBlackHole(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  const discCount = Math.floor(count * 0.68);
  const ringCount = Math.floor(count * 0.2);
  const innerCount = count - discCount - ringCount;

  let idx = 0;

  // 1. Flat hot accretion disc with Doppler beaming (approaching +X side brighter)
  for (let i = 0; i < discCount; i++, idx++) {
    const r = 0.95 + Math.pow(rng(), 0.8) * 1.75; // 0.95..2.7, denser inside
    const ang = rng() * Math.PI * 2;
    const y = gaussianRandom(rng) * 0.05;
    const px = r * Math.cos(ang);
    const pz = r * Math.sin(ang);

    const doppler = (Math.cos(ang) + 1) * 0.5; // 0..1
    const hotness = clamp01(0.55 + (1.15 - r * 0.28) * 0.4 + doppler * 0.35);

    positions[idx * 3] = px;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, 0.3, 1.0, 0.3); // mostly disc face
    colorMix[idx] = hotness;
    sizes[idx] = 0.7 + rng() * 0.5;
    material[idx] = 0.62 + doppler * 0.34; // beaming
  }

  // 2. Vertical lensed photon ring — the iconic thin ring over/under the shadow
  for (let i = 0; i < ringCount; i++, idx++) {
    const t = rng() * Math.PI * 2;
    const rr = 0.6 + rng() * 0.08;
    const px = Math.cos(t) * rr * 0.6;
    const py = Math.sin(t) * rr * 1.15;
    const pz = gaussianRandom(rng) * 0.03;
    const vert = Math.abs(Math.sin(t));
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.85 + vert * 0.15;
    sizes[idx] = 0.6 + rng() * 0.5;
    material[idx] = 0.8 + vert * 0.2;
  }

  // 3. Faint sparse inner haze just outside the shadow (event-horizon glow)
  for (let i = 0; i < innerCount; i++, idx++) {
    const r = 0.5 + Math.pow(rng(), 1.4) * 0.4; // 0.5..0.9
    const ang = rng() * Math.PI * 2;
    const y = gaussianRandom(rng) * 0.04;
    positions[idx * 3] = r * Math.cos(ang);
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = r * Math.sin(ang);
    writeNormal(normals, idx, 0, 1, 0);
    colorMix[idx] = 0.35 + rng() * 0.25;
    sizes[idx] = 0.4 + rng() * 0.35;
    material[idx] = 0.2; // dim — keep the center dark
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateNebula(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  // Puffy gas clumps
  const K = 14;
  const clumps: Array<{ x: number; y: number; z: number; rad: number; bright: number }> = [];
  for (let k = 0; k < K; k++) {
    const r = 1.1 + rng() * 1.7;
    const u = rng() * 2 - 1;
    const th = rng() * Math.PI * 2;
    const sp = Math.sqrt(Math.max(0, 1 - u * u));
    clumps.push({
      x: r * sp * Math.cos(th) * 1.25,
      y: r * u * 0.5,
      z: r * sp * Math.sin(th),
      rad: 0.55 + rng() * 0.95,
      bright: rng(),
    });
  }
  const brightest = [...clumps].sort((a, b) => b.bright - a.bright).slice(0, 4);

  const knotCount = Math.floor(count * 0.06);
  const dustCount = Math.floor(count * 0.14);
  const starCount = Math.floor(count * 0.05);
  const gasCount = count - knotCount - dustCount - starCount;

  let idx = 0;
  // 1. Soft gas clumps (large, soft, medium dimness)
  for (let i = 0; i < gasCount; i++, idx++) {
    const c = clumps[Math.floor(rng() * K)];
    const gx = c.x + gaussianRandom(rng) * c.rad * 0.45;
    const gy = c.y + gaussianRandom(rng) * c.rad * 0.3;
    const gz = c.z + gaussianRandom(rng) * c.rad * 0.45;
    positions[idx * 3] = gx;
    positions[idx * 3 + 1] = gy;
    positions[idx * 3 + 2] = gz;
    writeNormal(normals, idx, gx - c.x, gy - c.y, gz - c.z);
    colorMix[idx] = clamp01(0.15 + c.bright * 0.55 + rng() * 0.15);
    sizes[idx] = 1.0 + rng() * 1.2;
    material[idx] = 0.16 + c.bright * 0.2 + rng() * 0.1;
  }
  // 2. Bright H-II star-forming knots (compact, very bright)
  for (let i = 0; i < knotCount; i++, idx++) {
    const c = brightest[i % brightest.length];
    const gx = c.x + gaussianRandom(rng) * 0.22;
    const gy = c.y + gaussianRandom(rng) * 0.16;
    const gz = c.z + gaussianRandom(rng) * 0.22;
    positions[idx * 3] = gx;
    positions[idx * 3 + 1] = gy;
    positions[idx * 3 + 2] = gz;
    writeNormal(normals, idx, gx, gy, gz);
    colorMix[idx] = 0.85 + rng() * 0.15;
    sizes[idx] = 0.7 + rng() * 0.6;
    material[idx] = 0.9 + rng() * 0.1;
  }
  // 3. Dark dust filaments (thin, very dim, low color)
  for (let i = 0; i < dustCount; i++, idx++) {
    const a = clumps[Math.floor(rng() * K)];
    const b = clumps[Math.floor(rng() * K)];
    const t = rng();
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    const pz = a.z + (b.z - a.z) * t;
    positions[idx * 3] = px + gaussianRandom(rng) * 0.06;
    positions[idx * 3 + 1] = py + gaussianRandom(rng) * 0.06;
    positions[idx * 3 + 2] = pz + gaussianRandom(rng) * 0.06;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.05 + rng() * 0.1;
    sizes[idx] = 1.2 + rng() * 0.8;
    material[idx] = 0.04; // near-dark — occludes rather than glows
  }
  // 4. Sparse young stars (bright small points)
  for (let i = 0; i < starCount; i++, idx++) {
    const c = clumps[Math.floor(rng() * K)];
    const px = c.x + gaussianRandom(rng) * c.rad * 0.5;
    const py = c.y + gaussianRandom(rng) * c.rad * 0.3;
    const pz = c.z + gaussianRandom(rng) * c.rad * 0.5;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px, py, pz);
    colorMix[idx] = 0.8 + rng() * 0.2;
    sizes[idx] = 0.5 + rng() * 0.4;
    material[idx] = 0.92;
  }

  return { positions, normals, colorMix, sizes, material };
}

function generateDragon(count: number, rng: () => number): GeneratedTemplateBuffers {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const sizes = new Float32Array(count);
  const material = new Float32Array(count);

  // Serpentine spine, t=0 tail tip .. t=1 head
  const spine = (t: number): [number, number, number] => {
    const L = 5.4;
    const x = (t - 0.5) * L;
    const y = Math.sin(t * Math.PI * 1.25) * 0.85 * (1 - t * 0.25);
    const z = Math.sin(t * Math.PI * 0.9) * 0.5;
    return [x, y, z];
  };
  const tubeR = (t: number): number => 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7);

  const bodyCount = Math.floor(count * 0.58);
  const wingCount = Math.floor(count * 0.26);
  const headCount = Math.floor(count * 0.1);
  const tailCount = count - bodyCount - wingCount - headCount;

  let idx = 0;
  // 1. Body: tapered spine with a hot core toward the head
  for (let i = 0; i < bodyCount; i++, idx++) {
    const t = rng();
    const [bx, by, bz] = spine(t);
    const ang = rng() * Math.PI * 2;
    const rr = tubeR(t) * Math.sqrt(rng());
    const px = bx + Math.cos(ang) * rr * 0.8;
    const py = by + Math.sin(ang) * rr;
    const pz = bz + Math.cos(ang) * rr * 0.5;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, Math.cos(ang) * 0.4, Math.sin(ang), Math.cos(ang) * 0.3);
    colorMix[idx] = clamp01(0.25 + t * 0.6);
    sizes[idx] = 0.55 + rng() * 0.5;
    material[idx] = 0.32 + t * 0.35;
  }
  // 2. Wings: two swept membrane wings with bright leading-edge ribs
  const wingBase = spine(0.62);
  for (let i = 0; i < wingCount; i++, idx++) {
    const side = i % 2 === 0 ? 1 : -1;
    const span = rng(); // 0=body, 1=tip
    const chord = rng(); // 0=leading edge, 1=trailing
    const wx = -span * 2.3 - chord * 0.9;
    const wy = 0.25 + span * 0.55;
    const wz = side * (0.35 + span * 1.9);
    const px = wingBase[0] + wx + gaussianRandom(rng) * 0.05;
    const py = wingBase[1] + wy + gaussianRandom(rng) * 0.05;
    const pz = wingBase[2] + wz + gaussianRandom(rng) * 0.05;
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    const isRib = chord < 0.18 || span < 0.12;
    writeNormal(normals, idx, -wx * 0.2, 0.8, -wz * 0.2);
    colorMix[idx] = clamp01(0.45 + span * 0.35 + (isRib ? 0.2 : 0));
    sizes[idx] = isRib ? 0.8 + rng() * 0.5 : 0.55 + rng() * 0.45;
    material[idx] = isRib ? 0.55 : 0.16;
  }
  // 3. Head cluster + horns
  const headC = spine(1.0);
  for (let i = 0; i < headCount; i++, idx++) {
    const isHorn = i % 6 === 0;
    let px: number;
    let py: number;
    let pz: number;
    if (isHorn) {
      const hz = i % 12 === 0 ? 1 : -1;
      px = headC[0] + 0.35 + rng() * 0.25;
      py = headC[1] + 0.25 + rng() * 0.3;
      pz = headC[2] + hz * (0.15 + rng() * 0.35);
      writeNormal(normals, idx, 0.5, 0.6, hz * 0.4);
      colorMix[idx] = 0.5 + rng() * 0.2;
      sizes[idx] = 0.5 + rng() * 0.35;
      material[idx] = 0.5;
    } else {
      const rr = 0.34 * Math.cbrt(rng());
      const u = rng() * 2 - 1;
      const th = rng() * Math.PI * 2;
      const sp = Math.sqrt(Math.max(0, 1 - u * u));
      px = headC[0] + rr * sp * Math.cos(th);
      py = headC[1] + rr * u * 0.8;
      pz = headC[2] + rr * sp * Math.sin(th);
      writeNormal(normals, idx, px - headC[0], py - headC[1], pz - headC[2]);
      colorMix[idx] = 0.75 + rng() * 0.25; // glowing head
      sizes[idx] = 0.6 + rng() * 0.5;
      material[idx] = 0.75;
    }
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
  }
  // 4. Tapering glowing tail tip
  const tailC = spine(0.02);
  for (let i = 0; i < tailCount; i++, idx++) {
    const rr = 0.25 * Math.cbrt(rng());
    const u = rng() * 2 - 1;
    const th = rng() * Math.PI * 2;
    const sp = Math.sqrt(Math.max(0, 1 - u * u));
    const px = tailC[0] + rr * sp * Math.cos(th);
    const py = tailC[1] + rr * u;
    const pz = tailC[2] + rr * sp * Math.sin(th);
    positions[idx * 3] = px;
    positions[idx * 3 + 1] = py;
    positions[idx * 3 + 2] = pz;
    writeNormal(normals, idx, px - tailC[0], py - tailC[1], pz - tailC[2]);
    colorMix[idx] = 0.2 + rng() * 0.25;
    sizes[idx] = 0.45 + rng() * 0.4;
    material[idx] = 0.3;
  }

  return { positions, normals, colorMix, sizes, material };
}

export function generateTemplate(
  id: TemplateId,
  count: number,
  seed = 1337
): GeneratedTemplateBuffers {
  const rng = mulberry32(seed + id.length * 997);

  switch (id) {
    case 'heart':
      return generateHeart(count, rng);
    case 'flower':
      return generateFlower(count, rng);
    case 'saturn':
      return generateSaturn(count, rng);
    case 'fireworks':
      return generateFireworks(count, rng);
    case 'galaxy':
      return generateGalaxy(count, rng);
    case 'dna':
      return generateDna(count, rng);
    case 'torusKnot':
      return generateTorusKnot(count, rng);
    case 'quantum':
      return generateQuantum(count, rng);
    case 'blackhole':
      return generateBlackHole(count, rng);
    case 'nebula':
      return generateNebula(count, rng);
    case 'dragon':
      return generateDragon(count, rng);
  }
}

export function getTemplateMeta(id: TemplateId): TemplateMeta {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}
