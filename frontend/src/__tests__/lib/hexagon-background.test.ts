import { describe, expect, it } from 'vitest';
import {
  buildHexagonCells,
  hexagonCenterFade,
  hexagonGlow,
  hexagonRadius,
} from '@/lib/hexagon-background';

describe('latar heksagon login', () => {
  it('menipiskan kolom tengah tempat formulir dan membiarkan sisi layar penuh', () => {
    expect(hexagonCenterFade(960, 1920)).toBe(0.16);
    expect(hexagonCenterFade(0, 1920)).toBe(1);
    expect(hexagonCenterFade(1920, 1920)).toBe(1);
    const between = hexagonCenterFade(960 + 375, 1920);
    expect(between).toBeGreaterThan(0.16);
    expect(between).toBeLessThan(1);
  });

  it('menipiskan merata di layar kecil karena formulir memenuhi lebar', () => {
    expect(hexagonCenterFade(0, 390)).toBe(0.45);
    expect(hexagonCenterFade(195, 390)).toBe(0.45);
    expect(hexagonRadius(390)).toBeLessThan(hexagonRadius(1920));
  });

  it('nyala penuh di kursor, memudar menurut jarak, mati di luar jangkauan', () => {
    expect(hexagonGlow(0, 175)).toBe(1);
    expect(hexagonGlow(80, 175)).toBeGreaterThan(hexagonGlow(140, 175));
    expect(hexagonGlow(175, 175)).toBe(0);
    expect(hexagonGlow(400, 175)).toBe(0);
  });

  it('membangun sarang yang menutupi bidang dengan aksen minoritas yang tetap', () => {
    const cells = buildHexagonCells(1920, 900);
    expect(cells.length).toBeGreaterThan(500);
    expect(Math.max(...cells.map((c) => c.x))).toBeGreaterThanOrEqual(1920 - hexagonRadius(1920));
    expect(Math.max(...cells.map((c) => c.y))).toBeGreaterThanOrEqual(900 - hexagonRadius(1920));
    const accents = cells.filter((c) => c.accent).length;
    expect(accents).toBeGreaterThan(0);
    expect(accents).toBeLessThan(cells.length / 3);
    expect(buildHexagonCells(1920, 900).map((c) => c.accent)).toEqual(cells.map((c) => c.accent));
    expect(cells.every((c) => c.glow === 0 && c.fade > 0 && c.fade <= 1)).toBe(true);
  });
});
