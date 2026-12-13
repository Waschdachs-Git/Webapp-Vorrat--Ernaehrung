import { describe, expect, it } from 'vitest';
import { CYCLE_MS, progressAt, solve } from './ExerciseFigure';
import { SCENES } from './exerciseScenes';

const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

describe('figure', () => {
  it('keeps limb lengths in every pose of every scene', () => {
    for (const scene of Object.values(SCENES)) {
      for (const pose of [scene.a, scene.b]) {
        const j = solve(pose);
        expect(dist(j.hip, j.knee)).toBeCloseTo(50, 3);
        expect(dist(j.knee, j.ankle)).toBeCloseTo(46, 0);
        expect(dist(j.hip, j.shoulder)).toBeCloseTo(62, 3);
      }
    }
  });

  it('cycles from start to end and back', () => {
    expect(progressAt(0)).toBe(0);
    expect(progressAt(CYCLE_MS)).toBe(0);
    let max = 0;
    for (let ms = 0; ms < CYCLE_MS; ms += 20) max = Math.max(max, progressAt(ms));
    expect(max).toBe(1);
    for (let ms = 0; ms < CYCLE_MS; ms += 20) {
      expect(Math.abs(progressAt(ms + 20) - progressAt(ms))).toBeLessThan(0.1);
    }
  });
});
