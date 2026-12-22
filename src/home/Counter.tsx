"use client";

import { useEffect, useRef } from "react";
import { MEASURED, PROOF, at, countAgents } from "./agents";
import { Field, Paint, startField } from "./field";

const WORDS = "claudecodexcursorcopilot";
/** The number on one line, or two on narrow screens with the moving digits largest. */
const number = (n: number, family: string): Paint => (m, width, height) => {
  const all = n.toLocaleString("en-CA");
  const lines = width < 620 ? [all.slice(0, -3), all.slice(-3)] : [all];
  const slot = height / lines.length;
  m.font = `700 100px ${family}`;
  m.textAlign = "center";
  // Digits all get the same width, so nothing shifts as the number counts up.
  const zero = m.measureText("0").width;
  const wide = (ch: string) => (/\d/.test(ch) ? zero : m.measureText(ch).width);
  const box = m.measureText("0,");
  const tall = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
  lines.forEach((line, i) => {
    const total = line.split("").reduce((w, ch) => w + wide(ch), 0);
    const scale = Math.min(width / total, (slot * 0.94) / tall);
    const y = slot * i + (slot - tall * scale) / 2 + box.actualBoundingBoxAscent * scale;
    m.setTransform(scale, 0, 0, scale, 0, y);
    let x = 0;
    for (const ch of line) {
      m.fillText(ch, x + wide(ch) / 2, 0);
      x += wide(ch);
    }
  });
};

/** `offline` carries on from the measured total, for previews that can't reach GitHub. */
export default function Counter({ offline = false }: { offline?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const css = getComputedStyle(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let total = MEASURED;
    let field: Field | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let gone = false;
    const now = () => number(at(total, Date.now()), css.fontFamily);
    Promise.allSettled([
      document.fonts.load(`700 40px ${css.fontFamily}`),
      document.fonts.load(`700 12px ${css.getPropertyValue("--mono")}`),
    ]).then(() => {
      if (gone) return;
      field = startField(canvas, {
        paint: now(),
        words: WORDS,
        cell: (w) => (w < 620 ? [5, 8] : [7, 11]),
        speed: 0.35,
        still,
      });
      if (!still) timer = setInterval(() => field?.show(now()), 1000);
    });
    if (!offline)
      countAgents().then((t) => {
        total = t;
        if (!gone) field?.show(now());
      });
    return () => {
      gone = true;
      clearInterval(timer);
      field?.stop();
    };
  }, [offline]);

  return (
    <div className="live">
      <canvas ref={ref} role="img" aria-label={`About ${Math.round(MEASURED.count / 1e6)} million and rising`} />
      <div className="caption">
        <p>AI pull requests merged on GitHub with no review, since January 2026</p>
        <details className="how">
          <summary>How it&apos;s counted</summary>
          <p>
            GitHub&apos;s public search gives the total when you arrive, and it carries on at the recent average pace.
            Merging without review is common: 98% of these were, and so were 88% of all pull requests. Check it by agent:{" "}
            {PROOF.map(({ name, url }, i) => (
              <span key={name}>
                {i > 0 && ", "}
                <a href={url} target="_blank" rel="noopener">
                  {name}
                </a>
              </span>
            ))}
            .
          </p>
        </details>
      </div>
    </div>
  );
}
