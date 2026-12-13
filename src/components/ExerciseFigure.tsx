import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * A small animated figure (side view, facing right) for exercises that are
 * explained by movement instead of photos. A pose is a handful of numbers;
 * the figure is solved from them each frame, so limbs keep their length while
 * they move. Angles are in degrees, 0 = right, 90 = down (screen coordinates).
 */

export type Pt = [number, number];
export type Segment = 'thigh' | 'shin' | 'torso' | 'uarm' | 'farm';

export interface Pose {
  hip: Pt;
  /** Hip -> shoulder. */
  torso: number;
  /** Ankle position: the knee is solved from it ... */
  ankle?: Pt;
  /** ... or the leg is given by its two angles. */
  thigh?: number;
  shin?: number;
  /** Ankle -> toe. */
  foot: number;
  uarm: number;
  farm: number;
}

export interface Joints {
  hip: Pt;
  shoulder: Pt;
  head: Pt;
  elbow: Pt;
  hand: Pt;
  knee: Pt;
  ankle: Pt;
  toe: Pt;
}

export interface Scene {
  a: Pose;
  b: Pose;
  /** Visible part of the 400 x 300 canvas: x, y, width (4:3). */
  view?: [number, number, number];
  /** Segments of the working muscle, drawn in the accent colour. */
  highlight: Segment[];
  /** Drawn behind the body. */
  back?: (j: Joints, t: number) => ReactNode;
  /** Drawn in front of the body (pads, bars). */
  front?: (j: Joints, t: number) => ReactNode;
}

const L = { torso: 62, uarm: 30, farm: 28, thigh: 50, shin: 46, foot: 22, head: 22 };

const rad = (d: number) => (d * Math.PI) / 180;
const along = (p: Pt, deg: number, len: number): Pt => [
  p[0] + len * Math.cos(rad(deg)),
  p[1] + len * Math.sin(rad(deg)),
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blend(a: Pose, b: Pose, t: number): Pose {
  const pt = (p?: Pt, q?: Pt): Pt | undefined =>
    p && q ? [lerp(p[0], q[0], t), lerp(p[1], q[1], t)] : undefined;
  const n = (p?: number, q?: number): number | undefined =>
    p !== undefined && q !== undefined ? lerp(p, q, t) : undefined;
  return {
    hip: pt(a.hip, b.hip)!,
    torso: n(a.torso, b.torso)!,
    ankle: pt(a.ankle, b.ankle),
    thigh: n(a.thigh, b.thigh),
    shin: n(a.shin, b.shin),
    foot: n(a.foot, b.foot)!,
    uarm: n(a.uarm, b.uarm)!,
    farm: n(a.farm, b.farm)!,
  };
}

/** Knee for a given hip and ankle (two-bone solve), knee towards the front. */
function solveKnee(hip: Pt, ankle: Pt): Pt {
  const dx = ankle[0] - hip[0];
  const dy = ankle[1] - hip[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(L.thigh - L.shin) + 1), L.thigh + L.shin - 0.5);
  const cosA = (L.thigh ** 2 + d ** 2 - L.shin ** 2) / (2 * L.thigh * d);
  const a = Math.acos(Math.min(1, Math.max(-1, cosA)));
  const base = Math.atan2(dy, dx);
  return [hip[0] + L.thigh * Math.cos(base - a), hip[1] + L.thigh * Math.sin(base - a)];
}

export function solve(p: Pose): Joints {
  const shoulder = along(p.hip, p.torso, L.torso);
  const head = along(shoulder, p.torso, L.head);
  const elbow = along(shoulder, p.uarm, L.uarm);
  const hand = along(elbow, p.farm, L.farm);
  let knee: Pt;
  let ankle: Pt;
  if (p.ankle) {
    ankle = p.ankle;
    knee = solveKnee(p.hip, ankle);
  } else {
    knee = along(p.hip, p.thigh ?? 90, L.thigh);
    ankle = along(knee, p.shin ?? 90, L.shin);
  }
  const toe = along(ankle, p.foot, L.foot);
  return { hip: p.hip, shoulder, head, elbow, hand, knee, ankle, toe };
}

const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);

/** One cycle: rest, lift, rest, lower (a little slower than the lift). */
const HOLD = 450;
const UP = 1100;
const DOWN = 1500;
export const CYCLE_MS = HOLD * 2 + UP + DOWN;

export function progressAt(ms: number): number {
  const m = ms % CYCLE_MS;
  if (m < HOLD) return 0;
  if (m < HOLD + UP) return ease((m - HOLD) / UP);
  if (m < HOLD * 2 + UP) return 1;
  return 1 - ease((m - HOLD * 2 - UP) / DOWN);
}

const line = (a: Pt, b: Pt, w: number, cls: string, key?: string): ReactNode => (
  <line
    key={key}
    x1={a[0]}
    y1={a[1]}
    x2={b[0]}
    y2={b[1]}
    strokeWidth={w}
    strokeLinecap="round"
    className={cls}
  />
);

/** The scene at a fixed point of the movement (0 = start, 1 = end). */
export function FigureFrame({ scene, t }: { scene: Scene; t: number }): ReactNode {
  const j = solve(blend(scene.a, scene.b, t));
  const [vx, vy, vw] = scene.view ?? [60, 70, 280];
  const body = (s: Segment) => (scene.highlight.includes(s) ? 'stroke-accent' : 'stroke-muted');
  return (
    <svg viewBox={`${vx} ${vy} ${vw} ${(vw * 3) / 4}`} className="h-full w-full" role="img" aria-hidden="true">
      {scene.back?.(j, t)}
      {line(j.hip, j.shoulder, 13, body('torso'), 'torso')}
      <circle cx={j.head[0]} cy={j.head[1]} r={10} className="fill-surface stroke-muted" strokeWidth={4} />
      {line(j.shoulder, j.elbow, 8, body('uarm'), 'uarm')}
      {line(j.elbow, j.hand, 7, body('farm'), 'farm')}
      {line(j.hip, j.knee, 11, body('thigh'), 'thigh')}
      {line(j.knee, j.ankle, 9, body('shin'), 'shin')}
      {line(j.ankle, j.toe, 7, 'stroke-muted', 'foot')}
      {scene.front?.(j, t)}
    </svg>
  );
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** The animated figure with play/pause. Paused, a tap flips start and end. */
export function ExerciseFigure({ scene, title }: { scene: Scene; title: string }): ReactNode {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = (now: number) => {
      if (startRef.current === null) startRef.current = now;
      setT(progressAt(now - startRef.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      startRef.current = null;
    };
  }, [playing]);

  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-2"
      role="img"
      aria-label={`${title}: Bewegungsanimation`}
    >
      <button
        type="button"
        aria-label="Start- und Endposition wechseln"
        disabled={playing}
        onClick={() => setT((v) => (v < 0.5 ? 1 : 0))}
        className="absolute inset-0"
      >
        <FigureFrame scene={scene} t={t} />
      </button>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? 'Animation anhalten' : 'Animation abspielen'}
        className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white active:opacity-70"
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
    </div>
  );
}
