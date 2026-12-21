/**
 * One invented hockey shift, and the checks that run on it.
 *
 * Everything here is made up for the demo, but the arithmetic is real: speeds,
 * rejections and withheld numbers are all worked out from the positions, so
 * moving a reading on the rink genuinely changes the answer.
 *
 * Positions are in metres from the top-left corner of the rink.
 */

export const RINK = { w: 60.96, h: 25.91 };
export const STEP_S = 0.5;
export const USUAL_TOP = 29.5; // km/h, this skater's invented recent usual
export const FLAG_OVER = 0.1;
export const MAX_SPEED = 43; // km/h
export const MAX_ACCEL = 17; // m/s²
export const MIN_COVERAGE = 0.8;

const KMH = 3.6;

export type Reading = { i: number; t: number; x: number; y: number };
export type Edit = { x: number; y: number } | "missing";
export type Edits = Record<number, Edit>;

// ---------------------------------------------------------------- the shift

const WAYPOINTS: [number, number][] = [
  [27, 22], [18, 22.4], [9, 19], [6.2, 13], [11, 6.6], [22, 4.2], [34, 4.4],
  [45, 6.6], [52, 11.5], [53.2, 17.2], [46, 21.6], [36, 20.2], [29, 22.4],
];

// Speed in m/s against distance skated, in metres.
const PACE: [number, number][] = [
  [0, 2.4], [12, 6], [22, 5], [32, 5.6], [44, 8], [54, 9.25], [62, 9.1],
  [73, 6.4], [82, 4.6], [92, 5.2], [104, 4], [118, 2.4],
];

function catmull(p: number[], u: number) {
  const [a, b, c, d] = p;
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3);
}

function buildPath() {
  const at = (i: number) => WAYPOINTS[Math.max(0, Math.min(WAYPOINTS.length - 1, i))];
  const pts: { x: number; y: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const q = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 40; k++) {
      const x = catmull(q.map((p) => p[0]), k / 40);
      const y = catmull(q.map((p) => p[1]), k / 40);
      const last = pts[pts.length - 1];
      if (last) s += Math.hypot(x - last.x, y - last.y);
      pts.push({ x, y, s });
    }
  }
  return pts;
}

const PATH = buildPath();
const PATH_LENGTH = PATH[PATH.length - 1].s;

function paceAt(s: number) {
  for (let i = 1; i < PACE.length; i++) {
    const [s0, v0] = PACE[i - 1];
    const [s1, v1] = PACE[i];
    if (s <= s1) return v0 + ((v1 - v0) * (s - s0)) / (s1 - s0);
  }
  return PACE[PACE.length - 1][1];
}

function pointAt(s: number) {
  const i = Math.max(1, PATH.findIndex((p) => p.s >= s));
  const a = PATH[i - 1];
  const b = PATH[i];
  const u = (s - a.s) / (b.s - a.s || 1);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Where the skater really was. */
export const TRUTH: Reading[] = (() => {
  const out: Reading[] = [];
  const dt = 0.01;
  let s = 0;
  for (let k = 0; s < PATH_LENGTH; k++) {
    if (k % (STEP_S / dt) === 0) {
      const p = pointAt(s);
      out.push({ i: out.length, t: out.length * STEP_S, x: round(p.x), y: round(p.y) });
    }
    s += paceAt(s) * dt;
  }
  return out;
})();


/** The feed arrives with one bad reading already in it. */
export const GLITCH = 8;
export const RAW: Reading[] = TRUTH.map((r) => (r.i === GLITCH ? { ...r, x: r.x + 6.5, y: r.y - 1.5 } : r));

/** The second feed reports in feet, and one of its batches is delivered twice. */
export const isFeet = (i: number) => Math.floor(i / 5) % 2 === 1;
export const REPEATS = [15, 16, 17, 18, 19];
export const toFeet = (m: number) => m * 3.28084;

export function applyEdits(edits: Edits): Reading[] {
  return RAW.flatMap((r) => {
    const e = edits[r.i];
    if (e === "missing") return [];
    return [e ? { ...r, ...e } : r];
  });
}

/** Index of the fastest true reading: the demo's "break it" buttons aim here. */
export const PEAK = TRUTH.reduce(
  (best, r, i) => {
    if (!i) return best;
    const v = Math.hypot(r.x - TRUTH[i - 1].x, r.y - TRUTH[i - 1].y);
    return v > best.v ? { i, v } : best;
  },
  { i: 0, v: 0 },
).i;

// --------------------------------------------------------------- the checks

export type Rejection = { i: number; why: string };
export type Speed = { i: number; t: number; kmh: number };
export type Result = {
  kept: Reading[];
  rejected: Rejection[];
  missing: number[];
  /** Speed over the half second ending at reading i. Absent where it can't be trusted. */
  speeds: Map<number, number>;
  coverage: number;
  distance: number;
  top: Speed | null;
  /** Plain-language reason there is no top speed. */
  withheld: string | null;
  /** What the screen would have said with no checks at all. */
  uncheckedTop: number;
  /** Average speed, and what it would read if gaps were filled with zeros. */
  average: number;
  averageWithZeros: number;
  flagged: boolean;
};

const speed = (a: Reading, b: Reading) => (Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t)) * KMH;

/** How hard the skater would have to accelerate to pass through b, in m/s². */
function strain(a: Reading, b: Reading, c: Reading) {
  const h1 = b.t - a.t;
  const h2 = c.t - b.t;
  const ax = (c.x - b.x) / h2 - (b.x - a.x) / h1;
  const ay = (c.y - b.y) / h2 - (b.y - a.y) / h1;
  return (2 * Math.hypot(ax, ay)) / (h1 + h2);
}

function rejectImpossible(readings: Reading[]) {
  const kept = [...readings];
  const rejected: Rejection[] = [];
  while (kept.length > 3) {
    let worst = -1;
    let score = 1;
    for (let k = 0; k < kept.length; k++) {
      const a = kept[k - 1];
      const b = kept[k];
      const c = kept[k + 1];
      let s: number;
      if (a && c) s = strain(a, b, c) / MAX_ACCEL;
      else s = (a ? speed(a, b) : speed(b, c)) / MAX_SPEED;
      if (s > score) {
        score = s;
        worst = k;
      }
    }
    if (worst < 0) break;
    const b = kept[worst];
    const near = [kept[worst - 1], kept[worst + 1]].filter(Boolean);
    const needed = Math.max(...near.map((n) => (n.t < b.t ? speed(n, b) : speed(b, n))));
    rejected.push({
      i: b.i,
      why:
        needed > MAX_SPEED
          ? `Getting there would take ${Math.round(needed)} km/h`
          : "No one can change direction that fast",
    });
    kept.splice(worst, 1);
  }
  return { kept, rejected: rejected.sort((a, b) => a.i - b.i) };
}

export function analyse(readings: Reading[]): Result {
  const { kept, rejected } = rejectImpossible(readings);
  const arrived = new Set(readings.map((r) => r.i));
  const missing = TRUTH.filter((r) => !arrived.has(r.i)).map((r) => r.i);

  const speeds = new Map<number, number>();
  let distance = 0;
  let top: Speed | null = null;
  for (let k = 1; k < kept.length; k++) {
    const a = kept[k - 1];
    const b = kept[k];
    if (b.i - a.i !== 1) continue; // never guess across a gap
    const kmh = speed(a, b);
    speeds.set(b.i, kmh);
    distance += (kmh / KMH) * STEP_S;
    if (!top || kmh > top.kmh) top = { i: b.i, t: b.t, kmh };
  }

  const intervals = TRUTH.length - 1;
  const coverage = speeds.size / intervals;

  // If the skater was near full speed at the edge of a gap, the real top speed
  // may be inside it.
  let peakHidden = false;
  for (let i = 1; i <= intervals && top; i++) {
    if (speeds.has(i)) continue;
    const edges = [speeds.get(i - 1), speeds.get(i + 1)];
    if (edges.some((v) => v !== undefined && v >= top!.kmh * 0.9)) peakHidden = true;
  }

  let withheld: string | null = null;
  if (coverage < MIN_COVERAGE)
    withheld = `Only ${Math.round(coverage * 100)}% of the shift can be trusted. A top speed needs ${MIN_COVERAGE * 100}%.`;
  else if (peakHidden)
    withheld = "The skater was near full speed next to a gap, so the real top speed may be missing.";

  let uncheckedTop = 0;
  for (let k = 1; k < readings.length; k++) uncheckedTop = Math.max(uncheckedTop, speed(readings[k - 1], readings[k]));

  const total = Array.from(speeds.values()).reduce((s, v) => s + v, 0);
  return {
    kept,
    rejected,
    missing,
    speeds,
    coverage,
    distance,
    top: withheld ? null : top,
    withheld,
    uncheckedTop,
    average: total / (speeds.size || 1),
    averageWithZeros: total / intervals,
    flagged: !withheld && !!top && top.kmh > USUAL_TOP * (1 + FLAG_OVER),
  };
}
