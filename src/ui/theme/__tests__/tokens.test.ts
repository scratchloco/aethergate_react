import { alpha, color, opacity, radius, space } from '../tokens';

describe('design tokens', () => {
  it('uses the AetherGate orange on black', () => {
    expect(color.accent).toBe('#FF9F0A');
    expect(color.field).toBe('#000000');
  });

  it('builds accent strengths with an alpha channel', () => {
    expect(alpha('#FF9F0A', 1)).toBe('#FF9F0AFF');
    expect(alpha('#FF9F0A', 0)).toBe('#FF9F0A00');
    expect(color.text.secondary).toBe('#FF9F0ABF'); // 75%
    expect(color.line.standard).toBe('#FF9F0A73'); // 45%
    expect(color.fillFaint).toBe('#FF9F0A14'); // 8%
  });

  it('keeps the agreed scales', () => {
    expect(Object.values(opacity)).toEqual([1, 0.75, 0.55, 0.4, 1, 0.45, 0.35, 0.08, 0.78, 0.7]);
    expect(radius).toEqual({ small: 8, medium: 12, large: 16 });
    expect(space.page).toBe(20);
  });
});
