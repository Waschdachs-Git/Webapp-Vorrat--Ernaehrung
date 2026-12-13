import type { ReactNode } from 'react';
import type { Joints, Pt, Scene } from './ExerciseFigure';

/**
 * Movement scenes for the machine exercises. Side view, facing right, floor
 * at y = 270. Machines are simplified: what matters is where the body sits
 * and which part moves.
 */

const FLOOR = 270;

const rad = (d: number) => (d * Math.PI) / 180;
const dir = (deg: number): Pt => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
const mid = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

const bar = (a: Pt, b: Pt, w: number, cls: string, key: string): ReactNode => (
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

const FRAME = 'stroke-faint';
const PAD = 'stroke-text/75';

const floor = (key = 'floor'): ReactNode =>
  bar([30, FLOOR + 4], [370, FLOOR + 4], 4, 'stroke-border', key);

function plate(c: Pt, r: number, key: string): ReactNode {
  return (
    <g key={key}>
      <circle cx={c[0]} cy={c[1]} r={r} className="fill-surface-2 stroke-text/70" strokeWidth={5} />
      <circle cx={c[0]} cy={c[1]} r={r * 0.28} className="fill-text/70" />
    </g>
  );
}

/** Beinstrecker – seated, shins swing up against a roller. */
const legExtension: Scene = {
  a: { hip: [165, 190], torso: -100, thigh: 0, shin: 92, foot: 10, uarm: 78, farm: 18 },
  b: { hip: [165, 190], torso: -100, thigh: 0, shin: -6, foot: -25, uarm: 78, farm: 18 },
  highlight: ['thigh'],
  back: (j) => {
    const back: Pt = [-0.98, 0.17];
    return (
      <>
        {floor()}
        {bar([110, FLOOR], [250, FLOOR], 6, FRAME, 'base')}
        {bar([j.hip[0] - 22, j.hip[1] + 14], [j.hip[0] - 22, FLOOR], 6, FRAME, 'post')}
        {bar(add(j.hip, back, 14), add(j.shoulder, back, 14), 13, PAD, 'backrest')}
        {bar([j.hip[0] - 18, j.hip[1] + 15], [j.hip[0] + 62, j.hip[1] + 15], 13, PAD, 'seat')}
      </>
    );
  },
  front: (j) => {
    const q = mid(j.knee, j.ankle, 0.88);
    const pivot: Pt = [j.hip[0] + 58, j.hip[1] + 42];
    return (
      <>
        {bar(q, pivot, 5, FRAME, 'lever')}
        <circle cx={pivot[0]} cy={pivot[1]} r={5} className="fill-faint" />
        <circle cx={q[0]} cy={q[1]} r={7} className="fill-text/80" />
      </>
    );
  },
};

/** Leg Curl – lying face down, heels curl towards the seat. */
const legCurl: Scene = {
  a: { hip: [210, 148], torso: 180, thigh: 0, shin: 0, foot: -75, uarm: 100, farm: 170 },
  b: { hip: [210, 148], torso: 180, thigh: 0, shin: -112, foot: -190, uarm: 100, farm: 170 },
  highlight: ['thigh'],
  back: (j) => (
    <>
      {floor()}
      {bar([105, 166], [262, 166], 13, PAD, 'bench')}
      {bar([120, 172], [120, FLOOR], 6, FRAME, 'leg1')}
      {bar([250, 172], [250, FLOOR], 6, FRAME, 'leg2')}
      {bar([100, FLOOR], [290, FLOOR], 6, FRAME, 'base')}
      {bar(j.shoulder, add(j.shoulder, [-5, 40]), 5, FRAME, 'handle')}
    </>
  ),
  front: (j) => {
    const q = mid(j.knee, j.ankle, 0.85);
    const pivot: Pt = [272, 178];
    return (
      <>
        {bar(q, pivot, 5, FRAME, 'lever')}
        <circle cx={pivot[0]} cy={pivot[1]} r={5} className="fill-faint" />
        <circle cx={q[0]} cy={q[1]} r={7} className="fill-text/80" />
        {plate([pivot[0] + 26, pivot[1] + 12], 18, 'plate')}
      </>
    );
  },
};

/** Beinpresse – lying back, pushing a sled up an incline. */
const RAIL = -42;
const PRESS_HIP: Pt = [120, 208];
const legPress: Scene = {
  a: {
    hip: PRESS_HIP,
    torso: -132,
    ankle: add(PRESS_HIP, dir(RAIL), 56),
    foot: -132,
    uarm: 70,
    farm: 0,
  },
  b: {
    hip: PRESS_HIP,
    torso: -132,
    ankle: add(PRESS_HIP, dir(RAIL), 94),
    foot: -132,
    uarm: 70,
    farm: 0,
  },
  highlight: ['thigh'],
  view: [50, 60, 300],
  back: (j) => {
    const r = dir(RAIL);
    const n = dir(RAIL + 90);
    const start = add(add(PRESS_HIP, n, 34), r, -20);
    return (
      <>
        {floor()}
        {bar([60, FLOOR], [330, FLOOR], 6, FRAME, 'base')}
        {bar(add(start, r, -10), add(start, r, 190), 6, FRAME, 'rail')}
        {bar(add(j.hip, dir(-132), -4), add(j.shoulder, dir(-132), 6), 13, PAD, 'backrest')}
        {bar([j.hip[0] - 22, j.hip[1] + 12], [j.hip[0] + 8, j.hip[1] + 12], 12, PAD, 'seat')}
        {bar([j.hip[0] - 4, j.hip[1] + 12], [j.hip[0] - 4, FLOOR], 6, FRAME, 'post')}
      </>
    );
  },
  front: (j) => {
    const r = dir(RAIL);
    const n = dir(RAIL + 90);
    const c = add(j.ankle, r, 10);
    return (
      <>
        {bar(add(c, n, -30), add(c, n, 34), 9, 'stroke-text/80', 'sled')}
        {plate(add(add(c, r, 26), n, 14), 20, 'plate')}
      </>
    );
  },
};

/** Hackenschmidt – back on an inclined pad, sliding down towards the feet. */
const HACK_FEET: Pt = [196, 250];
const hackSquat: Scene = {
  a: { hip: [164, 164], torso: -112, ankle: HACK_FEET, foot: -5, uarm: 60, farm: 20 },
  b: { hip: [186, 214], torso: -112, ankle: HACK_FEET, foot: -5, uarm: 60, farm: 20 },
  highlight: ['thigh'],
  view: [70, 58, 300],
  back: (j) => {
    const d = dir(68);
    const n: Pt = [-0.93, 0.37];
    const c = add(j.hip, n, 18);
    return (
      <>
        {floor()}
        {bar([90, FLOOR], [330, FLOOR], 6, FRAME, 'base')}
        {bar(add([120, 130], n, 20), add([120, 130], d, 150), 5, FRAME, 'rail')}
        {bar([HACK_FEET[0] - 40, HACK_FEET[1] + 6], [HACK_FEET[0] + 70, HACK_FEET[1] - 18], 9, FRAME, 'platform')}
        {bar(add(c, d, -90), add(c, d, 40), 13, PAD, 'pad')}
        {plate(add(c, n, 34), 18, 'plate')}
      </>
    );
  },
  front: (j) => <circle cx={j.shoulder[0] + 3} cy={j.shoulder[1] - 6} r={9} className="fill-text/80" />,
};

/** Wadenheben – standing, shoulder pads, rising onto the toes. */
const BALL: Pt = [226, 248];
const calfRaise: Scene = {
  a: { hip: [205, 165], torso: -92, ankle: [BALL[0] - 22 * Math.cos(rad(-25)), BALL[1] - 22 * Math.sin(rad(-25))], foot: -25, uarm: 100, farm: 60 },
  b: { hip: [212, 134], torso: -92, ankle: [BALL[0] - 22 * Math.cos(rad(60)), BALL[1] - 22 * Math.sin(rad(60))], foot: 60, uarm: 100, farm: 60 },
  highlight: ['shin'],
  view: [90, 35, 330],
  back: () => (
    <>
      {floor()}
      {bar([150, FLOOR], [330, FLOOR], 6, FRAME, 'base')}
      <rect x={196} y={BALL[1]} width={52} height={FLOOR - BALL[1]} rx={4} className="fill-surface stroke-faint" strokeWidth={4} />
      {bar([180, 230], [180, 60], 6, FRAME, 'post')}
    </>
  ),
  front: (j) => (
    <>
      {bar([180, j.shoulder[1] - 12], [j.shoulder[0] + 8, j.shoulder[1] - 12], 5, FRAME, 'arm')}
      <rect x={j.shoulder[0] - 14} y={j.shoulder[1] - 22} width={34} height={13} rx={6} className="fill-text/80" />
      {plate([158, j.shoulder[1] - 6], 20, 'plate')}
    </>
  ),
};

/** Kreuzheben – bar from the floor to standing. */
const FEET: Pt = [204, 262];
const deadlift: Scene = {
  a: { hip: [148, 206], torso: -30, ankle: FEET, foot: 0, uarm: 90, farm: 90 },
  b: { hip: [200, 172], torso: -92, ankle: FEET, foot: 0, uarm: 90, farm: 90 },
  highlight: ['thigh'],
  view: [90, 55, 300],
  back: (j: Joints) => (
    <>
      {floor()}
      {plate(j.hand, 22, 'plate')}
    </>
  ),
  front: (j: Joints) => bar([j.hand[0] - 46, j.hand[1]], [j.hand[0] + 46, j.hand[1]], 4, 'stroke-faint', 'bar'),
};

export const SCENES: Record<string, Scene> = {
  'leg-extension': legExtension,
  'leg-curl': legCurl,
  'leg-press': legPress,
  'hack-squat': hackSquat,
  'calf-raise': calfRaise,
  deadlift,
};
