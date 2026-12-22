"use client";

import { useEffect, useRef } from "react";
import { Field, Paint, startField } from "./field";

/** Everything that can move. Distances are in body units: he is about 150 tall. */
type Pose = {
  x: number; // sideways from the middle
  lean: number; // radians, positive to the right
  hop: number; // height off the ground
  step: number; // -1 to 1, which foot is lifted
  wave: number; // forearm swing, radians
  flail: number; // 0 arms as normal, 1 thrown up
};

const REST: Pose = { x: 0, lean: 0, hop: 0, step: 0, wave: 0, flail: 0 };
const TALL = 150;

const man = (p: Pose): Paint => (m, width, height) => {
  const s = Math.min(width / 200, height / (TALL + 28));
  // A little left of centre, to leave room for the waving arm.
  m.translate(width / 2 + (p.x - 9) * s, height - 5 * s);
  m.scale(s, s);
  m.translate(0, -p.hop);
  m.lineWidth = 9;
  m.lineCap = "round";
  m.lineJoin = "round";
  const line = (...points: [number, number][]) => {
    m.beginPath();
    points.forEach(([x, y]) => m.lineTo(x, y));
    m.stroke();
  };
  // Feet stay planted while the hips follow the lean.
  const hip = 40 * Math.sin(p.lean);
  const spread = 23 + p.hop * 0.25;
  line([-spread, -Math.max(0, -p.step) * 9], [hip, -52], [spread, -Math.max(0, p.step) * 9]);
  m.translate(hip, -52);
  m.rotate(p.lean * 1.3);
  line([0, 0], [0, -46]);
  const up = p.flail;
  // One arm hangs, and the other waves from the elbow.
  line([0, -38], [-20 - 8 * up, -20 - 20 * up], [-31 - 14 * up, 3 - 72 * up]);
  const a = p.wave + 0.45;
  line([0, -38], [29, -30], [29 + 34 * Math.sin(a), -30 - 34 * Math.cos(a)]);
  m.beginPath();
  m.arc(0, -70, 19, 0, Math.PI * 2);
  m.fill();
};

/**
 * Waves on arrival. Hovering makes him wave and step away from the cursor, and
 * a click knocks him off balance.
 */
export default function StickMan() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pose = { ...REST };
    const speed = { x: 0, lean: 0, hop: 0 };
    let away = 0; // which way he wants to be, -1 to 1
    let waveUntil = 0;
    let field: Field | undefined;
    let gone = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let last = 0;

    const move = (dt: number, now: number) => {
      speed.x += ((away * 11 - pose.x) * 70 - speed.x * 11) * dt;
      speed.lean += ((away * 0.1 - pose.lean) * 75 - speed.lean * 4.5) * dt;
      pose.x += speed.x * dt;
      pose.lean = Math.max(-0.34, Math.min(0.34, pose.lean + speed.lean * dt));
      if (pose.hop > 0 || speed.hop > 0) {
        speed.hop -= 700 * dt;
        pose.hop = Math.max(0, pose.hop + speed.hop * dt);
        if (!pose.hop) speed.hop = 0;
      }
      pose.step = pose.hop ? 0 : Math.min(1, Math.abs(speed.x) / 25) * Math.sin(now / 55);
      pose.flail += (Math.min(1, Math.abs(speed.lean) / 2.5) - pose.flail) * Math.min(1, dt * 14);
      const waving = now < waveUntil ? 0.5 * Math.sin(now / 95) : 0;
      pose.wave += (waving - pose.wave) * Math.min(1, dt * 18);
    };
    const run = () => {
      if (timer || still || !field) return;
      last = performance.now();
      timer = setInterval(() => {
        const now = performance.now();
        // Small steps keep the springs steady when a frame is late.
        for (let left = Math.min(0.1, (now - last) / 1000); left > 0; left -= 0.01) move(Math.min(left, 0.01), now);
        last = now;
        field?.show(man(pose));
        const calm = Math.abs(speed.x) + Math.abs(pose.x - away * 11) < 0.5 && Math.abs(speed.lean) + Math.abs(pose.lean - away * 0.1) < 0.02;
        if (!calm || pose.hop || now < waveUntil + 300) return;
        clearInterval(timer);
        timer = undefined;
      }, 40);
    };
    const wave = (ms: number) => {
      waveUntil = Math.max(waveUntil, performance.now() + ms);
      run();
    };
    /** -1 if the pointer is to his right, so he goes left. */
    const from = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return e.clientX > b.left + b.width / 2 ? -1 : 1;
    };
    const near = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      away = from(e);
      wave(700);
    };
    const leave = () => {
      away = 0;
      run();
    };
    const bump = (e: PointerEvent) => {
      const way = from(e);
      speed.lean = way * 5.5;
      speed.x = way * 60;
      if (!pose.hop) speed.hop = 125;
      run();
    };

    document.fonts.load(`700 12px ${getComputedStyle(canvas).getPropertyValue("--mono")}`).finally(() => {
      if (gone) return;
      field = startField(canvas, {
        paint: man(REST),
        words: "hello",
        cell: (w) => (w < 300 ? [4, 6] : [5, 8]),
        speed: 1,
        sturdy: true,
        still,
      });
    });
    const later = [600, 9000].map((ms) => setTimeout(() => wave(2000), ms));
    canvas.addEventListener("pointermove", near);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointerdown", bump);
    return () => {
      gone = true;
      clearInterval(timer);
      later.forEach(clearTimeout);
      canvas.removeEventListener("pointermove", near);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointerdown", bump);
      field?.stop();
    };
  }, []);
  return <canvas ref={ref} className="man" role="img" aria-label="A stick man waving hello" />;
}
