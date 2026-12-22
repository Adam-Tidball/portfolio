import { latestActivity, Activity } from "./activity";
import type { Topic, Visitor } from "./lines";

/**
 * Notices what the visitor is looking at. Nothing leaves the browser: the only
 * thing kept between visits is a flag saying they have been here before.
 */

const STEP = 500;
const AWAY = 20_000; // no movement for this long means they have stepped away
const SEEN = "been-here";

let visitor: Visitor | null = null;
let listeners: (() => void)[] = [];

export const current = () => visitor;

export function poke() {
  if (!visitor || visitor.poked) return;
  visitor.poked = true;
  listeners.forEach((l) => l());
}

/** Start watching. Calls back when something changes that is worth a new line. */
export function watch(onChange: () => void, sample?: Activity) {
  listeners.push(onChange);
  if (!visitor) start(sample);
  return () => {
    listeners = listeners.filter((l) => l !== onChange);
  };
}

function start(sample?: Activity) {
  let returning = false;
  try {
    returning = localStorage.getItem(SEEN) === "1";
    localStorage.setItem(SEEN, "1");
  } catch {}
  const v: Visitor = {
    now: Date.now(),
    hour: new Date().getHours(),
    fromLinkedIn: /(^|\.)(linkedin\.com|lnkd\.in)$/.test(document.referrer ? new URL(document.referrer).hostname : ""),
    returning,
    poked: false,
    dwell: {},
    activity: sample ?? null,
  };
  visitor = v;

  let moved = Date.now();
  let mouse: { x: number; y: number } | null = null;
  const topicAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-topic]")?.dataset.topic as Topic | undefined;

  window.addEventListener("scroll", () => (moved = Date.now()), { passive: true });
  window.addEventListener("pointermove", (e) => {
    moved = Date.now();
    mouse = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
  }, { passive: true });

  setInterval(() => {
    v.now = Date.now();
    if (document.hidden || v.now - moved > AWAY) return;
    // What the mouse is on, or else whatever is in the middle of the screen.
    const topic = (mouse && topicAt(mouse.x, mouse.y)) || topicAt(window.innerWidth / 2, window.innerHeight / 2);
    if (topic) v.dwell[topic] = (v.dwell[topic] ?? 0) + STEP / 1000;
  }, STEP);

  if (!sample) {
    const refresh = async () => {
      if (!document.hidden) v.activity = (await latestActivity()) ?? v.activity;
    };
    refresh();
    setInterval(refresh, 5 * 60_000);
  }
}
