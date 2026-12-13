import type { Exercise, MuscleId } from './exercises';

/**
 * Muscle levels: every finished set earns XP for the muscles it trains, the
 * main muscle fully, helpers less. Pure functions – storage comes later.
 */

export const SECONDARY_SHARE = 0.4;

/** XP of one set: a base for showing up plus a share for the load moved. */
export function setXp(weightKg: number, reps: number): number {
  if (!(reps > 0)) return 0;
  const volume = Math.max(0, weightKg) * reps;
  return Math.round(10 + volume / 20);
}

export type MuscleXp = Partial<Record<MuscleId, number>>;

/** Spread a set's XP over the exercise's muscles. */
export function xpForSet(
  exercise: Pick<Exercise, 'primary' | 'secondary'>,
  weightKg: number,
  reps: number,
): MuscleXp {
  const xp = setXp(weightKg, reps);
  const out: MuscleXp = {};
  if (xp === 0) return out;
  const main = exercise.primary;
  for (const m of main) out[m] = (out[m] ?? 0) + xp / main.length;
  for (const m of exercise.secondary) {
    if (main.includes(m)) continue;
    out[m] = (out[m] ?? 0) + xp * SECONDARY_SHARE;
  }
  for (const m of Object.keys(out) as MuscleId[]) out[m] = Math.round(out[m]!);
  return out;
}

/** Total XP needed to reach `level` (level 1 = 0 XP). */
export function xpToReach(level: number): number {
  if (level <= 1) return 0;
  return Math.round(60 * Math.pow(level - 1, 1.6));
}

export interface LevelInfo {
  level: number;
  /** XP inside the current level. */
  into: number;
  /** XP the current level spans. */
  span: number;
  /** 0..1 */
  progress: number;
}

export function levelFromXp(xp: number): LevelInfo {
  const total = Math.max(0, xp);
  let level = 1;
  while (xpToReach(level + 1) <= total) level++;
  const from = xpToReach(level);
  const span = xpToReach(level + 1) - from;
  const into = total - from;
  return { level, into, span, progress: span > 0 ? into / span : 0 };
}
