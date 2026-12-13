import { describe, expect, it } from 'vitest';
import { levelFromXp, setXp, xpForSet, xpToReach } from './muscleLevels';

describe('muscle levels', () => {
  it('rewards load and reps, never negative', () => {
    expect(setXp(0, 10)).toBe(10);
    expect(setXp(100, 5)).toBeGreaterThan(setXp(60, 5));
    expect(setXp(80, 0)).toBe(0);
    expect(setXp(-5, 10)).toBe(10);
  });

  it('gives the main muscle more than helpers', () => {
    const xp = xpForSet({ primary: ['chest'], secondary: ['triceps', 'shoulders'] }, 80, 8);
    expect(xp.chest!).toBeGreaterThan(xp.triceps!);
    expect(xp.triceps).toBe(xp.shoulders);
    expect(xpForSet({ primary: ['chest'], secondary: [] }, 80, 0)).toEqual({});
  });

  it('splits between several main muscles and ignores duplicates', () => {
    const xp = xpForSet({ primary: ['lats', 'biceps'], secondary: ['lats'] }, 0, 10);
    expect(xp).toEqual({ lats: 5, biceps: 5 });
  });

  it('has a rising, consistent level curve', () => {
    expect(levelFromXp(0)).toMatchObject({ level: 1, into: 0 });
    for (let l = 1; l < 50; l++) expect(xpToReach(l + 1)).toBeGreaterThan(xpToReach(l));
    const at = xpToReach(7);
    expect(levelFromXp(at).level).toBe(7);
    expect(levelFromXp(at - 1).level).toBe(6);
    const mid = levelFromXp((xpToReach(3) + xpToReach(4)) / 2);
    expect(mid.level).toBe(3);
    expect(mid.progress).toBeGreaterThan(0.4);
    expect(mid.progress).toBeLessThan(0.6);
  });
});
