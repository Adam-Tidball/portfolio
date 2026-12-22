const TICK = 50; // ms
const GLYPHS = "abcdefghijklmnopqrstuvwxyz";

/** Paints a solid shape. Whatever it covers gets filled with letters. */
export type Paint = (m: CanvasRenderingContext2D, width: number, height: number) => void;

type Options = {
  paint: Paint;
  /** The letters to fill it with, in order. Lower case, no spaces. */
  words: string;
  /** Letter size for a canvas this wide. */
  cell: (width: number) => [number, number];
  /** Share of changed letters that switch on each tick. Higher is crisper. */
  speed: number;
  /** Ignore the cursor instead of losing letters to it. */
  sturdy?: boolean;
  /** Never animate. */
  still: boolean;
};

export type Field = {
  show: (paint: Paint) => void;
  stop: () => void;
};

/**
 * A big shape drawn out of tiny letters. Running a cursor through it knocks
 * letters out, and they repair themselves.
 */
export function startField(canvas: HTMLCanvasElement, { paint, words, cell: cellFor, speed, sturdy, still }: Options): Field {
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(canvas);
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

  /** Which cells the shape covers. */
  function mask() {
    const c = document.createElement("canvas");
    c.width = cols * CW;
    c.height = rows * CH;
    const m = c.getContext("2d", { willReadFrequently: true })!;
    paint(m, c.width, c.height);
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
    const g = GLYPHS.indexOf(words[(q + r * 17) % words.length]);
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
      if (lit[i] !== want[i] && Math.random() < speed) {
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
    [CW, CH] = cellFor(w);
    cols = Math.floor(w / CW);
    rows = Math.floor(h / CH);
    bad = new Uint8Array(cols * rows);
    until = new Float64Array(cols * rows);
    drawAtlas();
    want = mask();
    lit = want.slice();
    for (let i = 0; i < lit.length; i++) cell(i);
  }

  let visible = true;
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
  };
  const theme = window.matchMedia("(prefers-color-scheme: dark)");
  const size = new ResizeObserver(resize);
  // Rest while off screen.
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    visible = e.isIntersecting;
    if (e.isIntersecting && !still) frame = requestAnimationFrame(loop);
  });
  size.observe(canvas);
  seen.observe(canvas);
  if (!still && !sturdy) {
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", move);
  }
  theme.addEventListener("change", resize);

  return {
    show(next) {
      paint = next;
      if (still) resize();
      else if (visible) want = mask();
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

