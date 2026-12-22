"use client";

import { useEffect, useRef } from "react";
import { Field, startField } from "./field";
import { BALL, Ball, Chair, Pose, SIT, STAND, man, reach, waving } from "./man";

type Act = "stand" | "juggle" | "boot" | "fetch" | "pull" | "settle" | "listen" | "back";

const PACE = 44; // body units a second
const SEAT = 8; // where the chair ends up
const TOW = 28; // how far behind him the chair trails
const SIT_AFTER = 6_000; // ms on the page before he fetches a chair
const SIT_AGAIN = 12_000; // ms after being knocked off it
const BEAT = 600; // ms
const GRAVITY = 600;
const TOE = 35; // where he keeps the ball, in front of him
const TOUCH = 27; // height of the ball when he meets it
const KICK = 216; // sends it up for about 0.7 seconds

/**
 * He waves when you arrive or come back, and juggles a ball. Before long he
 * boots it away, pulls up a chair and listens to music. He shies away from the
 * cursor. A click knocks him off balance, and off his chair.
 */
export default function StickMan() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let field: Field | undefined;
    let gone = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let last = 0;

    let act: Act = "stand";
    let since = performance.now();
    let sitAt = since + SIT_AFTER;
    let stops: number[] = []; // places left to walk to
    let x = 0;
    let facing = 1;
    let stride = 0;
    let chair: Chair | undefined;
    let ball: (Ball & { vx: number; vy: number; loose: boolean }) | undefined;
    let touches = 0;
    let shoved = false; // the chair is on its way out
    const pose: Pose = { ...STAND };

    // Knocks and dodges ride on top of whatever he's doing.
    const push = { x: 0, lean: 0, hop: 0 };
    const speed = { x: 0, lean: 0, hop: 0 };
    let away = 0; // -1 to 1, which side he'd rather be on
    let waveUntil = 0;
    let flail = 0;

    const begin = (next: Act, now: number) => {
      act = next;
      since = now;
      const edge = reach(canvas.clientWidth, canvas.clientHeight) + 40;
      stops = { stand: [], juggle: [], boot: [], fetch: [edge], pull: [SEAT - TOW], settle: [SEAT], listen: [], back: [0] }[next];
      if (next === "juggle") {
        touches = 0;
        // The first ball rolls in, and so does a new one whenever the last is gone.
        if (!ball || ball.loose) ball = { x: edge, y: BALL, vx: -110, vy: 0, loose: false };
      }
      if (next === "pull") {
        chair = { x: x + TOW, tilt: 0.35 };
        shoved = false;
      }
    };

    /** What he does next, once the current thing is finished. */
    const decide = (now: number) => {
      const t = now - since;
      const arrived = !stops.length;
      if (act === "stand" && t > 700 && now > waveUntil) begin("juggle", now);
      else if (act === "boot" && t > 1100) begin("fetch", now);
      else if (act === "fetch" && arrived) begin("pull", now);
      else if (act === "pull" && arrived) begin("settle", now);
      else if (act === "back" && arrived) begin("stand", now);
      else if (act === "settle" && arrived) begin("listen", now);
    };

    /** Moves the ball, and gives it a touch when it drops to his foot. */
    const roll = (dt: number, now: number) => {
      if (!ball) return;
      const edge = reach(canvas.clientWidth, canvas.clientHeight) + 40;
      ball.x += ball.vx * dt;
      ball.vy -= GRAVITY * dt;
      ball.y += ball.vy * dt;
      if (ball.y < BALL) {
        ball.y = BALL;
        ball.vy = Math.abs(ball.vy) > 60 ? -ball.vy * 0.6 : 0;
      }
      if (ball.loose) {
        if (ball.x > edge) ball = undefined;
        return;
      }
      if (ball.vx < 0 && ball.x <= TOE) Object.assign(ball, { x: TOE, vx: 0 });
      if (act !== "juggle" || ball.vx) return;
      if (ball.y === BALL && !ball.vy) ball.vy = KICK + 30;
      else if (ball.vy < 0 && ball.y <= TOUCH) {
        ball.y = TOUCH;
        ball.vy = KICK;
        if (now < sitAt || ++touches < 3) return;
        Object.assign(ball, { vx: 210, vy: 260, loose: true });
        begin("boot", now);
      }
    };

    const move = (dt: number, now: number) => {
      decide(now);
      roll(dt, now);
      let walking = false;
      if (stops.length) {
        const left = stops[0] - x;
        const step = Math.min(Math.abs(left), PACE * dt);
        x += Math.sign(left) * step;
        stride += step / 15;
        facing = Math.sign(left) || facing;
        walking = true;
        if (Math.abs(left) < 0.5) stops.shift();
      }

      if (chair) {
        if (act === "pull") chair.x = x + TOW;
        else chair.tilt *= Math.exp(-dt * 12);
        if (shoved) chair.x += 170 * dt;
        if (shoved && chair.x > reach(canvas.clientWidth, canvas.clientHeight) + 40) chair = undefined;
      }

      const want: Pose = { ...STAND };
      const sway = Math.sin(now / 650);
      if (act === "listen") {
        const beat = Math.abs(Math.sin((now * Math.PI) / BEAT));
        Object.assign(want, SIT);
        want.headY = 5 - 7 * beat;
        want.headX = -2 + 2 * Math.sin((now * Math.PI) / BEAT);
        want.footRY = 7 * beat;
        want.handLY = 27 - 6 * beat;
      } else if (walking) {
        const swing = Math.sin(stride);
        want.hipY = 53;
        want.knees = -facing;
        want.lean = facing * 0.05;
        want.footLX = facing * 17 * swing;
        want.footRX = -want.footLX;
        want.footLY = Math.max(0, Math.cos(stride)) * 9;
        want.footRY = Math.max(0, -Math.cos(stride)) * 9;
        want.handLX = -facing * 20 * swing - 4;
        want.handRX = facing * 20 * swing + 4;
        want.handLY = want.handRY = 46;
        want.elbowL = want.elbowR = facing;
        if (act === "pull") Object.assign(want, { lean: 0.08, handRX: 31, handRY: 52, elbowR: -0.4 });
      } else if (act === "juggle" && ball && !ball.vx) {
        // The foot comes up as the ball comes down. It lags, so it starts early.
        const due = ball.vy < 0 ? (ball.y - TOUCH) / -ball.vy : 1;
        const lift = ball.vy > KICK * 0.55 || due < 0.12 ? 1 : 0;
        Object.assign(want, { hipX: -4, lean: -0.05, footLX: -10, footRX: TOE - 4 + 3 * lift, footRY: 5 + 13 * lift, knees: -1 });
        Object.assign(want, { handLX: -42, handLY: 6 - 6 * lift, handRX: 40, handRY: -12 - 6 * lift, elbowL: -0.6, elbowR: 0.6, headX: 3 });
      } else if (act === "boot" && now - since < 450) {
        Object.assign(want, { lean: -0.18, footLX: -8, footRX: 50, footRY: 36, handLX: -44, handLY: -10, handRX: 34, handRY: 24 });
      } else {
        want.lean = sway * 0.035;
        want.hipY = 51 + sway;
      }
      if (now < waveUntil) {
        if (act !== "pull" && act !== "boot") Object.assign(want, waving(0.5 * Math.sin(now / 95)));
        want.headX = 0;
      }
      const ease = 1 - Math.exp(-dt * 13);
      for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (want[k] - pose[k]) * ease;

      const seated = act === "listen";
      speed.x += ((seated ? 0 : away * 11) - push.x) * 70 * dt - speed.x * 11 * dt;
      speed.lean += ((seated ? 0 : away * 0.1) - push.lean) * 75 * dt - speed.lean * 4.5 * dt;
      push.x += speed.x * dt;
      push.lean = Math.max(-0.34, Math.min(0.34, push.lean + speed.lean * dt));
      if (push.hop > 0 || speed.hop > 0) {
        speed.hop -= 700 * dt;
        push.hop = Math.max(0, push.hop + speed.hop * dt);
        if (!push.hop) speed.hop = 0;
      }
      flail += (Math.min(1, Math.abs(speed.lean) / 2.5) - flail) * Math.min(1, dt * 14);
    };

    const draw = (now: number) => {
      const up = act === "listen" ? 0 : flail;
      const mix = (a: number, b: number) => a + (b - a) * up;
      const p: Pose = {
        ...pose,
        x: x + push.x,
        hop: push.hop,
        lean: pose.lean + push.lean,
        handLX: mix(pose.handLX, -45),
        handLY: mix(pose.handLY, -31),
      };
      const listening = act === "listen" ? now - since - 500 : -1;
      const near = ball && !ball.loose ? { x: ball.x + push.x, y: ball.y } : ball;
      field?.show(man(p, { chair, ball: near, music: listening > 0 ? listening / 1000 : undefined }));
    };

    const tick = () => {
      const now = performance.now();
      // Small steps keep the springs steady when a frame is late.
      for (let left = Math.min(0.1, (now - last) / 1000); left > 0; left -= 0.01) move(Math.min(left, 0.01), now);
      last = now;
      draw(now);
    };

    /** 1 if the pointer is to his left, so he goes right. */
    const from = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      const him = b.left + b.width / 2 + (x * b.width) / 2 / reach(b.width, b.height);
      return e.clientX > him ? -1 : 1;
    };
    const near = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      away = from(e);
    };
    const leave = () => (away = 0);
    const bump = (e: PointerEvent) => {
      const now = performance.now();
      const way = from(e);
      speed.lean = way * 5.5;
      speed.x = way * 60;
      if (!push.hop) speed.hop = 125;
      if (act === "juggle" && ball && !ball.vx) {
        Object.assign(ball, { vx: 150, vy: 200, loose: true });
        sitAt = Math.max(sitAt, now + 6000);
        begin("stand", now);
      }
      if (!chair) return;
      shoved = true;
      sitAt = now + SIT_AGAIN;
      if (act === "pull" || act === "settle" || act === "listen") begin("back", now);
    };

    // Settled, not loaded: the fallback font fails on devices without Arial.
    Promise.allSettled([document.fonts.load(`700 12px ${getComputedStyle(canvas).getPropertyValue("--mono")}`)]).then(() => {
      if (gone) return;
      field = startField(canvas, {
        paint: man({ ...STAND, ...waving(0) }),
        words: "hello",
        cell: (w) => (w < 480 && window.innerWidth < 620 ? [4, 6] : [5, 8]),
        speed: 1,
        sturdy: true,
        still,
      });
    });
    // He holds still while nobody can see him, and waves when they're back.
    let onScreen = false;
    let leftAt = -Infinity;
    const watch = () => {
      const now = performance.now();
      const visible = onScreen && !document.hidden;
      if (visible === !!timer || still) return;
      if (!visible) {
        clearInterval(timer);
        timer = undefined;
        leftAt = now;
        return;
      }
      last = now;
      if (now - leftAt > 1500) waveUntil = now + 2800;
      timer = setInterval(tick, 40);
    };
    const seen = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      watch();
    });
    seen.observe(canvas);
    document.addEventListener("visibilitychange", watch);
    if (!still) {
      canvas.addEventListener("pointermove", near);
      canvas.addEventListener("pointerleave", leave);
      canvas.addEventListener("pointerdown", bump);
    }
    return () => {
      gone = true;
      clearInterval(timer);
      seen.disconnect();
      document.removeEventListener("visibilitychange", watch);
      canvas.removeEventListener("pointermove", near);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointerdown", bump);
      field?.stop();
    };
  }, []);
  return <canvas ref={ref} className="man" role="img" aria-label="A stick man waving hello" />;
}
