import { describe, expect, it } from 'vitest';
import { TEMPLATES, generateTemplate } from './templates';

describe('Particle Templates', () => {
  it('generates finite, well-proportioned buffers, unit normals, and materials for every template', () => {
    const count = 2000;

    for (const meta of TEMPLATES) {
      const result = generateTemplate(meta.id, count, 42);
      expect(result.positions.length).toBe(count * 3);
      expect(result.normals.length).toBe(count * 3);
      expect(result.colorMix.length).toBe(count);
      expect(result.sizes.length).toBe(count);
      expect(result.material.length).toBe(count);

      let maxAbs = 0;
      for (let i = 0; i < count; i++) {
        const x = result.positions[i * 3];
        const y = result.positions[i * 3 + 1];
        const z = result.positions[i * 3 + 2];
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
        expect(Number.isFinite(z)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(x), Math.abs(y), Math.abs(z));

        const nx = result.normals[i * 3];
        const ny = result.normals[i * 3 + 1];
        const nz = result.normals[i * 3 + 2];
        const nLen = Math.hypot(nx, ny, nz);
        expect(Number.isFinite(nLen)).toBe(true);
        expect(nLen).toBeCloseTo(1, 3);

        expect(result.colorMix[i]).toBeGreaterThanOrEqual(0);
        expect(result.colorMix[i]).toBeLessThanOrEqual(1);
        expect(result.sizes[i]).toBeGreaterThan(0);
        expect(result.material[i]).toBeGreaterThanOrEqual(0);
        expect(result.material[i]).toBeLessThanOrEqual(1);
      }

      // Should span meaningful 3D space without exploding
      expect(maxAbs).toBeGreaterThan(1.0);
      expect(maxAbs).toBeLessThan(8.0);
    }
  });

  it('produces distinct geometries for heart, flower, saturn, and fireworks', () => {
    const count = 500;
    const heart = generateTemplate('heart', count).positions;
    const flower = generateTemplate('flower', count).positions;
    const saturn = generateTemplate('saturn', count).positions;
    const fireworks = generateTemplate('fireworks', count).positions;

    expect(heart[0]).not.toBeCloseTo(flower[0], 3);
    expect(saturn[0]).not.toBeCloseTo(fireworks[0], 3);
  });
});
