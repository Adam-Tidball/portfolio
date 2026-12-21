"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The time in Vancouver, drawn from thousands of small readings.
 *
 * Some readings go bad, on their own or under the visitor's cursor. Bad ones
 * turn red, get dropped and are replaced. If too many are bad at once, the big
 * number is withheld: it shows dashes, never a wrong time.
 */

const CW = 7;
const CH = 11;
const TICK = 50; // ms
const WITHHOLD = 0.13; // share of bad readings that hides the number
const RESTORE = 0.03;

const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Vancouver",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type Stats = { readings: number; dropped: number; withheld: boolean };

function run(canvas: HTMLCanvasElement, report: (s: Stats) => void) {
  const ctx = canvas.getContext("2d")!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = getComputedStyle(canvas);
  const mono = css.getPropertyValue("--mono");
  const GLYPHS = "0123456789:?";

  let cols = 0;
  let rows = 0;
  let dpr = 1;
  let atlas: HTMLCanvasElement;
  let time = new Uint8Array(0); // cells that make up the time
  let want = time; // cells that should be lit now
  let lit = time;
  let bad = time; // 0 good, 1 bad, 2 dropped
  let until = new Float64Array(0);
  let count = 1;
  let dropped = 0;
  let withheld = false;
  let calm = 0;
  let shown = "";
  let now = "";
  let nextFault = 1800;

  /** Which cells fall inside the big text. */
  function mask(text: string) {
    const c = document.createElement("canvas");
    c.width = cols * CW;
    c.height = rows * CH;
    const m = c.getContext("2d", { willReadFrequently: true })!;
    const lines = c.width < 620 ? text.split(":") : [text];
    const box = { w: c.width * 0.98, h: c.height / lines.length };
    m.font = `700 100px ${css.fontFamily}`;
    const wide = Math.max(...lines.map((l) => m.measureText(l).width));
    const size = Math.min((box.w / wide) * 100, box.h / 0.78);
    m.font = `700 ${size}px ${css.fontFamily}`;
    m.textBaseline = "alphabetic";
    lines.forEach((l, i) => {
      const x = lines.length > 1 ? 0 : c.width - m.measureText(l).width;
      m.fillText(l, x, box.h * i + box.h / 2 + size * 0.355);
    });
    const px = m.getImageData(0, 0, c.width, c.height).data;
    const out = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        let hit = 0;
        for (const [dx, dy] of [[1, 2], [5, 2], [3, 5], [1, 8], [5, 8]])
          hit += px[((r * CH + dy) * c.width + q * CW + dx) * 4 + 3] > 127 ? 1 : 0;
        out[r * cols + q] = hit >= 3 ? 1 : 0;
      }
    return out;
  }

  /** Pre-draw each glyph in both colours; copying is far cheaper than text. */
  function drawAtlas() {
    atlas = document.createElement("canvas");
    atlas.width = GLYPHS.length * CW * dpr;
    atlas.height = 2 * CH * dpr;
    const a = atlas.getContext("2d")!;
    a.scale(dpr, dpr);
    a.font = `700 11.5px ${mono}`;
    a.textBaseline = "middle";
    a.textAlign = "center";
    [css.color, css.getPropertyValue("--bad")].forEach((colour, y) => {
      a.fillStyle = colour;
      GLYPHS.split("").forEach((g, x) => a.fillText(g, x * CW + CW / 2, y * CH + CH / 2 + 0.5));
    });
  }

  function cell(i: number) {
    const q = i % cols;
    const r = (i - q) / cols;
    ctx.clearRect(q * CW, r * CH, CW, CH);
    if (!lit[i] || bad[i] === 2) return;
    const g = bad[i] ? Math.floor(Math.random() * GLYPHS.length) : GLYPHS.indexOf(now[(q + r * 3) % now.length]);
    ctx.drawImage(atlas, g * CW * dpr, bad[i] * CH * dpr, CW * dpr, CH * dpr, q * CW, r * CH, CW, CH);
  }

  function setTime() {
    now = clock.format(new Date());
    const next = now.slice(0, 5);
    if (next === shown) return;
    shown = next;
    time = mask(next);
    count = time.reduce((s, v) => s + v, 0) || 1;
    canvas.setAttribute("aria-label", `The time in Vancouver is ${next}`);
    if (!withheld) want = time;
  }

  function spoil(x: number, y: number, radius: number) {
    const t = performance.now();
    for (let r = Math.floor((y - radius) / CH); r <= (y + radius) / CH; r++)
      for (let q = Math.floor((x - radius) / CW); q <= (x + radius) / CW; q++) {
        if (q < 0 || r < 0 || q >= cols || r >= rows) continue;
        const i = r * cols + q;
        if (!time[i] || bad[i] || Math.hypot(q * CW - x, r * CH - y) > radius * (0.6 + Math.random() * 0.4)) continue;
        bad[i] = 1;
        until[i] = t + 500 + Math.random() * 700;
        cell(i);
      }
  }

  function tick(t: number) {
    setTime();
    if (!still && t > nextFault) {
      const i = Math.floor(Math.random() * time.length);
      if (time[i]) {
        spoil((i % cols) * CW, Math.floor(i / cols) * CH, 18 + Math.random() * 26);
        nextFault = t + 1100 + Math.random() * 1500;
      }
    }
    let wrong = 0;
    for (let i = 0; i < time.length; i++) {
      let dirty = false;
      if (bad[i]) {
        if (time[i]) wrong++;
        if (t > until[i]) {
          if (bad[i] === 1) {
            bad[i] = 2;
            dropped++;
            until[i] = t + 350 + Math.random() * 900;
          } else bad[i] = 0;
          dirty = true;
        } else dirty = bad[i] === 1 && Math.random() < 0.2;
      }
      if (lit[i] !== want[i] && (still || Math.random() < 0.22)) {
        lit[i] = want[i];
        dirty = true;
      }
      if (dirty || (lit[i] && !still && Math.random() < 0.025)) cell(i);
    }
    const share = wrong / count;
    if (share > RESTORE) calm = t;
    if (!withheld && share > WITHHOLD) {
      withheld = true;
      want = mask("––:––");
    } else if (withheld && t - calm > 500) {
      withheld = false;
      want = time;
    }
    report({ readings: count, dropped, withheld });
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    cols = Math.floor(w / CW);
    rows = Math.floor(h / CH);
    bad = new Uint8Array(cols * rows);
    until = new Float64Array(cols * rows);
    withheld = false;
    shown = "";
    drawAtlas();
    setTime();
    lit = want.slice();
    for (let i = 0; i < lit.length; i++) cell(i);
  }

  let frame = 0;
  let last = 0;
  const loop = (t: number) => {
    frame = requestAnimationFrame(loop);
    if (t - last < TICK) return;
    last = t;
    tick(t);
  };
  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    spoil(e.clientX - b.left, e.clientY - b.top, 38);
  };
  const theme = window.matchMedia("(prefers-color-scheme: dark)");
  const size = new ResizeObserver(resize);
  // Rest while off screen.
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    if (e.isIntersecting) frame = requestAnimationFrame(loop);
  });
  size.observe(canvas);
  seen.observe(canvas);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", move);
  theme.addEventListener("change", resize);
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    seen.disconnect();
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerdown", move);
    theme.removeEventListener("change", resize);
  };
}

export default function Clock() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    const canvas = ref.current!;
    const css = getComputedStyle(canvas);
    Promise.allSettled([
      document.fonts.load(`700 40px ${css.fontFamily}`),
      document.fonts.load(`700 12px ${css.getPropertyValue("--mono")}`),
    ]).then(() => {
      if (!gone)
        stop = run(canvas, (s) =>
          setStats((p) => (p && p.readings === s.readings && p.dropped === s.dropped && p.withheld === s.withheld ? p : s)),
        );
    });
    return () => {
      gone = true;
      stop();
    };
  }, []);
  return (
    <div className="clock">
      <canvas ref={ref} role="img" aria-label="The time in Vancouver" />
      <p>
        {stats?.withheld
          ? "Too many bad readings. Showing nothing until they're replaced."
          : `The time in Vancouver, from ${stats ? stats.readings.toLocaleString("en-CA") : "thousands of"} readings. ${stats?.dropped ? `${stats.dropped.toLocaleString("en-CA")} bad ones dropped.` : "Run your cursor through it."}`}
      </p>
    </div>
  );
}
