"use client";

import { useEffect, useRef } from "react";
import { Field, Paint, startField } from "./field";

/** Fingers and thumb as [from x, from y, to x, to y], in a 100 by 108 box. */
const FINGERS = [
  [37, 62, 21, 21],
  [47, 58, 41, 7],
  [58, 58, 63, 9],
  [68, 63, 85, 29],
  [40, 90, 6, 62],
];

/** An open hand, turned about the wrist. */
const hand = (angle: number): Paint => (m, width, height) => {
  const s = Math.min(width / 118, height / 110);
  m.translate(width / 2, height - 6 * s);
  m.rotate(angle);
  m.scale(s, s);
  m.translate(-50, -102);
  m.lineCap = "round";
  m.lineWidth = 10.5;
  for (const [x1, y1, x2, y2] of FINGERS) {
    m.beginPath();
    m.moveTo(x1, y1);
    m.lineTo(x2, y2);
    m.stroke();
  }
  m.beginPath();
  m.roundRect(32, 56, 41, 47, [12, 12, 19, 19]);
  m.fill();
};

const REST = 0.1;
const WAVE = 2200; // ms

/** Waves on arrival, once more a little later, and whenever a cursor reaches it. */
export default function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let field: Field | undefined;
    let gone = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const wave = () => {
      if (timer || still) return;
      const from = performance.now();
      timer = setInterval(() => {
        const t = Math.min(1, (performance.now() - from) / WAVE);
        field?.show(hand(REST + 0.3 * Math.sin(t * Math.PI * 6) * Math.sin(t * Math.PI)));
        if (t < 1) return;
        clearInterval(timer);
        timer = undefined;
      }, 50);
    };
    document.fonts.load(`700 12px ${getComputedStyle(canvas).getPropertyValue("--mono")}`).finally(() => {
      if (gone) return;
      field = startField(canvas, {
        paint: hand(REST),
        words: "hello",
        cell: () => [5, 8],
        speed: 0.6,
        still,
      });
    });
    const later = [600, 9000].map((ms) => setTimeout(wave, ms));
    canvas.addEventListener("pointerenter", wave);
    return () => {
      gone = true;
      clearInterval(timer);
      later.forEach(clearTimeout);
      canvas.removeEventListener("pointerenter", wave);
      field?.stop();
    };
  }, []);
  return <canvas ref={ref} className="wave" role="img" aria-label="A waving hand" />;
}
