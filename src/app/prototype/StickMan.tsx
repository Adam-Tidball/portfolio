"use client";

import { useEffect, useRef } from "react";
import { Field, startField } from "./field";
import { Chair, Pose, SIT, STAND, man, reach, waving } from "./man";

type Act = "stand" | "stroll" | "fetch" | "pull" | "settle" | "read";

const STROLL = 20; // body units a second
const PACE = 44; // when he has somewhere to be
const SEAT = 8; // where the chair ends up
const TOW = 28; // how far behind him the chair trails
const SIT_AFTER = 25_000; // ms on the page before he fetches a chair
const SIT_AGAIN = 15_000; // ms after being knocked off it

/**
 * He waves when you arrive or come back, wanders about, and once you've been
 * here a while he pulls up a chair and reads. He shies away from the cursor. A
 * click knocks him off balance, and off his chair.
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
      stops = { stand: [], stroll: [-32, 30, 0], fetch: [edge], pull: [SEAT - TOW], settle: [SEAT], read: [] }[next];
      if (next === "pull") {
        chair = { x: x + TOW, tilt: 0.35 };
        shoved = false;
      }
    };

    /** What he does next, once the current thing is finished. */
    const decide = (now: number) => {
      const t = now - since;
      const arrived = !stops.length;
      if (act === "stand" && t > 3200 && now > waveUntil) begin(now > sitAt ? "fetch" : "stroll", now);
      else if (act === "stroll" && arrived) begin(now > sitAt ? "fetch" : "stand", now);
      else if (act === "fetch" && arrived) begin("pull", now);
      else if (act === "pull" && arrived) begin("settle", now);
      else if (act === "settle" && arrived) begin("read", now);
    };

    const move = (dt: number, now: number) => {
      decide(now);
      let walking = false;
      if (stops.length) {
        const left = stops[0] - x;
        const step = Math.min(Math.abs(left), (act === "stroll" ? STROLL : PACE) * dt);
        x += Math.sign(left) * step;
        stride += step / (act === "stroll" ? 11 : 15);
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
      if (act === "read") {
        Object.assign(want, SIT);
        want.footLY = Math.max(0, Math.sin(now / 230)) * 6 * (Math.sin(now / 2600) > 0 ? 1 : 0); // taps a foot now and then
        want.headX += sway;
      } else if (walking) {
        const swing = Math.sin(stride);
        want.hipY = 53;
        want.knees = -facing;
        want.lean = facing * 0.05;
        const long = act === "stroll" ? 12 : 17;
        want.footLX = facing * long * swing;
        want.footRX = -want.footLX;
        want.footLY = Math.max(0, Math.cos(stride)) * 9;
        want.footRY = Math.max(0, -Math.cos(stride)) * 9;
        want.handLX = -facing * (long + 2) * swing - 4;
        want.handRX = facing * (long + 2) * swing + 4;
        want.handLY = want.handRY = 46;
        want.elbowL = want.elbowR = facing;
        if (act === "pull") Object.assign(want, { lean: 0.08, handRX: 31, handRY: 52, elbowR: -0.4 });
      } else {
        want.lean = sway * 0.035;
        want.hipY = 51 + sway;
      }
      if (now < waveUntil) {
        if (act !== "pull") Object.assign(want, waving(0.5 * Math.sin(now / 95)));
        want.headX = 0;
      }
      const ease = 1 - Math.exp(-dt * 13);
      for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (want[k] - pose[k]) * ease;

      const seated = act === "read";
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
      const up = act === "read" ? 0 : flail;
      const mix = (a: number, b: number) => a + (b - a) * up;
      const p: Pose = {
        ...pose,
        x: x + push.x,
        hop: push.hop,
        lean: pose.lean + push.lean,
        handLX: mix(pose.handLX, -45),
        handLY: mix(pose.handLY, -31),
      };
      const turning = ((now - since) % 4200) / 600;
      field?.show(man(p, chair, act === "read" && now - since > 500 ? Math.min(1, turning) : undefined));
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
      if (!chair) return;
      shoved = true;
      sitAt = now + SIT_AGAIN;
      if (act === "pull" || act === "settle" || act === "read") begin("stand", now);
    };

    document.fonts.load(`700 12px ${getComputedStyle(canvas).getPropertyValue("--mono")}`).finally(() => {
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
