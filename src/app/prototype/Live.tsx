"use client";

import { useEffect, useRef, useState } from "react";
import type { Activity } from "./activity";
import { Line, closing, nextLine } from "./lines";
import { current, poke, watch } from "./visitor";

/**
 * A line for this visitor in huge letters, drawn from the words underneath it.
 * Running a cursor through it knocks letters out, and they repair themselves.
 */

const TICK = 50; // ms
const GLYPHS = "0123456789abcdefghijklmnopqrstuvwxyz?";

type Field = {
  /** Draw this text, built from these smaller words. */
  show: (big: string, words: string) => void;
  stop: () => void;
};

function startField(canvas: HTMLCanvasElement, still: boolean, first: [string, string], onPoke: () => void): Field {
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(canvas);
  let [big, words] = first;
  let CW = 7; // cell size, smaller on narrow screens so the big letters stay readable
  let CH = 11;
  let cols = 0;
  let rows = 0;
  let dpr = 1;
  let atlas: HTMLCanvasElement;
  let want = new Uint8Array(0); // cells that should be lit
  let lit = want;
  let bad = want; // 0 good, 1 red, 2 dropped
  let until = new Float64Array(0); // when a cell's current state ends

  /** Which cells fall inside the big text. */
  function mask(text: string) {
    const c = document.createElement("canvas");
    c.width = cols * CW;
    c.height = rows * CH;
    const m = c.getContext("2d", { willReadFrequently: true })!;
    const cut = text.lastIndexOf(" ");
    const lines = c.width < 620 && cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
    const slot = c.height / lines.length;
    lines.forEach((l, i) => {
      // Each line grows until it fills the width or its share of the height.
      m.font = `700 100px ${css.fontFamily}`;
      let b = m.measureText(l);
      const tall = m.measureText("0y").actualBoundingBoxAscent + m.measureText("0y").actualBoundingBoxDescent;
      const size = 100 * Math.min(c.width / (b.actualBoundingBoxRight + b.actualBoundingBoxLeft), (slot * 0.94) / tall);
      m.font = `700 ${size}px ${css.fontFamily}`;
      b = m.measureText(l);
      const h = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent;
      m.fillText(l, b.actualBoundingBoxLeft, slot * i + (slot - h) / 2 + b.actualBoundingBoxAscent);
    });
    const px = m.getImageData(0, 0, c.width, c.height).data;
    const out = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        let hit = 0;
        for (const [dx, dy] of [[0.2, 0.2], [0.8, 0.2], [0.5, 0.5], [0.2, 0.8], [0.8, 0.8]])
          hit += px[(Math.floor((r + dy) * CH) * c.width + Math.floor((q + dx) * CW)) * 4 + 3] > 127 ? 1 : 0;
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
    a.font = `700 ${CH * 1.05}px ${css.getPropertyValue("--mono")}`;
    a.textBaseline = "middle";
    a.textAlign = "center";
    [css.color, css.getPropertyValue("--bad")].forEach((colour, y) => {
      a.fillStyle = colour;
      GLYPHS.toUpperCase().split("").forEach((g, x) => a.fillText(g, x * CW + CW / 2, y * CH + CH / 2 + 0.5));
    });
  }

  function cell(i: number) {
    const q = i % cols;
    const r = (i - q) / cols;
    ctx.clearRect(q * CW, r * CH, CW, CH);
    if (!lit[i] || bad[i] === 2) return;
    // Spaces are closed up so the big letters stay solid.
    const text = words.replace(/[^a-z0-9?]/g, "");
    const g = GLYPHS.indexOf(text[(q + r * 17) % text.length]);
    ctx.drawImage(atlas, g * CW * dpr, bad[i] * CH * dpr, CW * dpr, CH * dpr, q * CW, r * CH, CW, CH);
  }

  function spoil(x: number, y: number) {
    const t = performance.now();
    const radius = 34;
    for (let r = Math.max(0, Math.floor((y - radius) / CH)); r < Math.min(rows, (y + radius) / CH); r++)
      for (let q = Math.max(0, Math.floor((x - radius) / CW)); q < Math.min(cols, (x + radius) / CW); q++) {
        const i = r * cols + q;
        if (!lit[i] || bad[i] || Math.hypot(q * CW - x, r * CH - y) > radius * (0.6 + Math.random() * 0.4)) continue;
        bad[i] = 1;
        until[i] = t + 250 + Math.random() * 500;
        cell(i);
      }
  }

  function tick(t: number) {
    for (let i = 0; i < want.length; i++) {
      let dirty = false;
      if (bad[i] && t > until[i]) {
        bad[i] = bad[i] === 1 ? 2 : 0;
        until[i] = t + 250 + Math.random() * 500;
        dirty = true;
      }
      if (lit[i] !== want[i] && Math.random() < 0.2) {
        lit[i] = want[i];
        dirty = true;
      }
      if (dirty) cell(i);
    }
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    [CW, CH] = w < 620 ? [5, 8] : [7, 11];
    cols = Math.floor(w / CW);
    rows = Math.floor(h / CH);
    bad = new Uint8Array(cols * rows);
    until = new Float64Array(cols * rows);
    drawAtlas();
    want = mask(big);
    lit = want.slice();
    for (let i = 0; i < lit.length; i++) cell(i);
  }

  let knocks = 0;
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
    spoil(e.clientX - b.left, e.clientY - b.top);
    knocks += 1;
    if (knocks === 25) onPoke();
  };
  const theme = window.matchMedia("(prefers-color-scheme: dark)");
  const size = new ResizeObserver(resize);
  // Rest while off screen.
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    if (e.isIntersecting && !still) frame = requestAnimationFrame(loop);
  });
  size.observe(canvas);
  seen.observe(canvas);
  if (!still) {
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", move);
  }
  theme.addEventListener("change", resize);

  return {
    show(nextBig, nextWords) {
      big = nextBig;
      words = nextWords;
      if (still) return resize();
      want = mask(big);
      for (let i = 0; i < lit.length; i++) if (lit[i]) cell(i);
    },
    stop() {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", move);
      theme.removeEventListener("change", resize);
    },
  };
}

const HOLD = 7000; // ms a line stays up
const MIN_HOLD = 2500; // before something they did can replace it

type Props = {
  /** The top of the page greets and nudges. The end has one closing line. */
  place: "top" | "end";
  /** Shown instead of asking GitHub, for previews that have no network. */
  sample?: Activity;
};

export default function Live({ place, sample }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const field = useRef<Field | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [paused, setPaused] = useState(false);
  const shown = useRef<Line | null>(null);

  // Choose lines.
  useEffect(() => {
    if (paused) return;
    let said: string[] = shown.current ? [shown.current.id] : [];
    let since = 0;
    let visible = false;
    const say = () => {
      const v = current();
      if (!v || !visible) return;
      const next = place === "end" ? closing(v) : nextLine(v, said);
      if (next.id !== shown.current?.id || next.big !== shown.current.big) {
        shown.current = next;
        setLine(next);
      }
      said = [...said.filter((id) => id !== next.id), next.id];
      since = Date.now();
    };
    const stop = watch(() => {
      // They did something: answer soon, but let the current line be read.
      if (place === "top") since = Math.min(since, Date.now() - HOLD + MIN_HOLD);
    }, sample);
    const seen = new IntersectionObserver(
      ([e]) => {
        const arrived = e.isIntersecting && !visible;
        visible = e.isIntersecting;
        if (arrived) say();
      },
      { threshold: 0.35 },
    );
    seen.observe(ref.current!);
    const id = setInterval(() => {
      if (place === "top" && visible && !document.hidden && Date.now() - since > HOLD) say();
    }, 250);
    return () => {
      stop();
      seen.disconnect();
      clearInterval(id);
    };
  }, [place, sample, paused]);

  // Draw them.
  useEffect(() => {
    if (!line) return;
    if (field.current) {
      field.current.show(line.big, line.say.toLowerCase());
      return;
    }
    const canvas = ref.current!;
    const css = getComputedStyle(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gone = false;
    Promise.allSettled([
      document.fonts.load(`700 40px ${css.fontFamily}`),
      document.fonts.load(`700 12px ${css.getPropertyValue("--mono")}`),
    ]).then(() => {
      if (!gone && !field.current) field.current = startField(canvas, still, [line.big, line.say.toLowerCase()], poke);
    });
    return () => {
      gone = true;
    };
  }, [line]);

  useEffect(
    () => () => {
      field.current?.stop();
      field.current = null;
    },
    [],
  );

  return (
    <div className="live">
      <canvas ref={ref} role="img" aria-label={line?.big ?? "Welcome"} />
      <div className="caption">
        <p>
          {line?.say} {line?.link && <a href={line.link.href}>{line.link.text}</a>}
        </p>
        {place === "top" && (
          <button type="button" onClick={() => setPaused(!paused)}>{paused ? "Play" : "Pause"}</button>
        )}
      </div>
    </div>
  );
}
