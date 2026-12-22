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
  headY: number;
};

export const STAND: Pose = {
  x: 0, hop: 0, hipX: 0, hipY: 52, lean: 0,
  footLX: -23, footLY: 0, footRX: 23, footRY: 0,
  handLX: -31, handLY: 41, handRX: 27, handRY: 42,
  elbowL: 1, elbowR: -1, knees: 0, headX: 0, headY: 0,
};

/** Forearm up, swung by an angle. */
export const waving = (swing: number): Partial<Pose> => ({
  handRX: 29 + 34 * Math.sin(0.45 + swing),
  handRY: 8 - 34 * Math.cos(0.45 + swing),
  elbowR: 1,
});

/** Sitting on a chair that stands at his x, facing left, hands on his knees. */
export const SIT: Partial<Pose> = {
  hipX: 12, hipY: 33, lean: 0.02, footLX: -17, footRX: -42, knees: 1,
  handLX: -31, handLY: 27, handRX: -22, handRY: 30, elbowL: -0.7, elbowR: -0.7, headX: -2,
};

export type Chair = { x: number; tilt: number };

/** Where the middle of the ball is, as a height off the ground. */
export type Ball = { x: number; y: number };
export const BALL = 9;

type Props = {
  chair?: Chair;
  ball?: Ball;
  /** Seconds he has been listening to music. No headphones without it. */
  music?: number;
};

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

export const man = (p: Pose, { chair, ball, music }: Props = {}): Paint => (m, width, height) => {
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

  if (ball) {
    m.beginPath();
    m.arc(ball.x, -ball.y, BALL, 0, Math.PI * 2);
    m.fill();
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
  m.arc(p.headX, -70 + p.headY, 19, 0, Math.PI * 2);
  m.fill();

  if (music === undefined) return;
  m.translate(p.headX, -70 + p.headY);
  m.lineWidth = 4.5;
  m.beginPath();
  m.arc(0, 0, 29, Math.PI, 0);
  m.stroke();
  for (const side of [-1, 1]) {
    m.beginPath();
    m.roundRect(side * 27 - 6, -7, 12, 22, 5);
    m.fill();
  }

  // Notes drift up on alternate sides, one every second.
  m.translate(0, -p.headY);
  for (const age of [music % 2, (music + 1) % 2]) {
    if (music < age || age > 1.7) continue;
    const side = Math.floor((music - age) + 0.5) % 2 ? 1 : -1;
    note(m, side * (53 + 4 * Math.sin(age * 4)), -6 - age * 20);
  }
};

function note(m: CanvasRenderingContext2D, x: number, y: number) {
  m.beginPath();
  m.ellipse(x - 5, y, 7, 5.5, 0, 0, Math.PI * 2);
  m.fill();
  m.lineWidth = 4;
  m.beginPath();
  m.moveTo(x + 1, y);
  m.lineTo(x + 1, y - 24);
  m.lineTo(x + 11, y - 17);
  m.stroke();
}
