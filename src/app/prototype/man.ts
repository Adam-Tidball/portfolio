import type { Paint } from "./field";

/**
 * How the stick man is drawn. Distances are in body units: he is about 140
 * tall, x runs right and y runs down from the ground.
 */
export type Pose = {
  x: number;
  hop: number;
  /** Hips, relative to x: sideways, and height off the ground. */
  hipX: number;
  hipY: number;
  lean: number;
  /** Feet, relative to x: sideways, and height off the ground. */
  footLX: number;
  footLY: number;
  footRX: number;
  footRY: number;
  /** Hands, relative to the shoulders. */
  handLX: number;
  handLY: number;
  handRX: number;
  handRY: number;
  /** Which way joints bend, -1 to 1. */
  elbowL: number;
  elbowR: number;
  knees: number;
  headX: number;
};

export const STAND: Pose = {
  x: 0, hop: 0, hipX: 0, hipY: 52, lean: 0,
  footLX: -23, footLY: 0, footRX: 23, footRY: 0,
  handLX: -31, handLY: 41, handRX: 27, handRY: 42,
  elbowL: 1, elbowR: -1, knees: 0, headX: 0,
};

/** Forearm up, swung by an angle. */
export const waving = (swing: number): Partial<Pose> => ({
  handRX: 29 + 34 * Math.sin(0.45 + swing),
  handRY: 8 - 34 * Math.cos(0.45 + swing),
  elbowR: 1,
});

/** Sitting on a chair that stands at his x, facing left with a book. */
export const SIT: Partial<Pose> = {
  hipX: 12, hipY: 33, lean: 0.03, footLX: -17, footRX: -42, knees: 1,
  handLX: -51, handLY: 16, handRX: -46, handRY: 17, elbowL: -0.5, elbowR: -0.5, headX: -3,
};

export type Chair = { x: number; tilt: number };

/** How much room he has either side, for a canvas this size. */
const scaleFor = (width: number, height: number) => Math.min(width / 200, height / 178);
export const reach = (width: number, height: number) => width / 2 / scaleFor(width, height);

type Point = [number, number];

/** Where an elbow or knee goes, for two equal bones between a and b. */
function joint([ax, ay]: Point, [bx, by]: Point, bone: number, bend: number): Point {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const out = (Math.sqrt(Math.max(0, bone * bone - (d * d) / 4)) * bend) / d;
  return [(ax + bx) / 2 - dy * out, (ay + by) / 2 + dx * out];
}

/** `page` runs from 0 to 1 as a page turns. No book without it. */
export const man = (p: Pose, chair?: Chair, page?: number): Paint => (m, width, height) => {
  const s = scaleFor(width, height);
  m.translate(width / 2, height - 5 * s);
  m.scale(s, s);
  m.lineCap = "round";
  m.lineJoin = "round";
  const line = (...points: Point[]) => {
    m.beginPath();
    points.forEach(([x, y]) => m.lineTo(x, y));
    m.stroke();
  };

  if (chair) {
    // Tilts onto its back legs while it's being dragged.
    m.save();
    m.translate(chair.x + 30, 0);
    m.rotate(chair.tilt);
    m.lineWidth = 6;
    line([-34, 0], [-32, -21], [0, -21], [5, -72]);
    line([0, -21], [2, 0]);
    m.restore();
  }

  m.translate(p.x, -p.hop);
  m.lineWidth = 9;
  const hip: Point = [p.hipX + 40 * Math.sin(p.lean), -p.hipY];
  for (const foot of [[p.footLX, -p.footLY], [p.footRX, -p.footRY]] as Point[]) line(hip, joint(hip, foot, 28.5, p.knees), foot);

  m.translate(...hip);
  m.rotate(p.lean * 1.3);
  const shoulder: Point = [0, -38];
  const left: Point = [p.handLX, -38 + p.handLY];
  const right: Point = [p.handRX, -38 + p.handRY];
  line([0, 0], [0, -46]);
  line(shoulder, joint(shoulder, left, 30, p.elbowL), left);
  line(shoulder, joint(shoulder, right, 30, p.elbowR), right);
  m.beginPath();
  m.arc(p.headX, -70, 19, 0, Math.PI * 2);
  m.fill();

  if (page === undefined) return;
  // An open book, seen from the cover side, with a gap for the spine.
  m.translate(p.handLX - 2, -38 + p.handLY - 5);
  for (const side of [-1, 1]) {
    m.beginPath();
    for (const [x, y] of [[2, 0], [27, -5], [27, -36], [2, -31]]) m.lineTo(side * x, y);
    m.fill();
  }
  if (page > 0 && page < 1) {
    m.lineWidth = 4;
    const a = Math.PI * (0.12 + 0.76 * page);
    line([0, -34], [25 * Math.cos(a), -34 - 16 * Math.sin(a)]);
  }
};
