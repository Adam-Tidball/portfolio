"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Edits, FLAG_OVER, isFeet, PEAK, RAW, REPEATS, RINK, Reading, Result, STEP_S, TRUTH, USUAL_TOP,
  analyse, applyEdits, toFeet,
} from "./model";

const LIMIT = USUAL_TOP * (1 + FLAG_OVER);
const N = TRUTH.length;
const LAST_STEP = 5;
const ARRIVE = 9; // readings per second while collecting
const SCAN = 10; // readings per second while checking
const HERO_RATE = 1.5; // times real speed
const CLEAN = analyse(TRUTH);

const STOPS = ["Start", "Collect", "Check", "Flag", "Explain", "Decide"];
const AGENTS = ["", "Collector", "Checker", "Flagger", "Explainer", "You"];

const COPY = [
  {
    title: "I make sure the numbers on the screen are right",
    body: "I'm Adam Tidball, a data engineer at OpenSport. Follow one hockey shift from raw tracking data to a coach's decision, and try to break it on the way.",
  },
  {
    title: "Two feeds, one definition",
    body: "One feed sends metres and the other sends feet, and one batch turns up twice. The collector converts readings as they arrive and ignores repeats.",
  },
  {
    title: "Now try to break it",
    body: "The checker asks of every reading: could a person skate this? Drag any dot somewhere it shouldn't be, or use the buttons.",
  },
  {
    title: "A plain rule raises the flag",
    body: `If top speed is more than 10% above this skater's usual ${USUAL_TOP} km/h, flag it. Anyone can read that rule, and anyone can argue with it.`,
  },
  {
    title: "Every figure has a source",
    body: "It turns the result into a sentence, using only figures worked out from the readings. Pick one to see its source.",
  },
  {
    title: "The last call is yours",
    body: "You're the coach, and this skater is due back on the ice. The software has given you its evidence. What do you do?",
  },
];

// ------------------------------------------------------------------ helpers

type Pt = { x: number; y: number };

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const mix = (a: Pt, b: Pt, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

/** Position part-way between readings, at fractional index k. */
function along(points: Pt[], k: number) {
  const i = clamp(Math.floor(k), 0, points.length - 1);
  return mix(points[i], points[Math.min(points.length - 1, i + 1)], clamp(k - i, 0, 1));
}

const line = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("");

function usePrefersStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setStill(q.matches);
    read();
    q.addEventListener("change", read);
    return () => q.removeEventListener("change", read);
  }, []);
  return still;
}

/** Seconds since the current step began. Stops ticking once the step has played out. */
function useStepClock(step: number, still: boolean) {
  const [t, setT] = useState(0);
  const start = useRef(0);
  const finish = useCallback(() => {
    start.current = -1e9;
    setT(1e6);
  }, []);
  useEffect(() => {
    if (still) {
      setT(1e6);
      return;
    }
    let frame = 0;
    start.current = performance.now();
    setT(0);
    const tick = (now: number) => {
      const s = Math.max(0, (now - start.current) / 1000);
      setT(s);
      if (step === 0 || s < 9) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step, still]);
  return [t, finish] as const;
}

function useWidth<T extends Element>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width || 1000));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

// ---------------------------------------------------------------- the rink

function Markings() {
  const mid = RINK.h / 2;
  const dots = [9.45, 51.51].flatMap((x) => [6.25, 19.66].map((y) => [x, y]));
  return (
    <g className="marks">
      <rect className="blue" x={22.71} y={0} width={0.6} height={RINK.h} />
      <rect className="blue" x={37.65} y={0} width={0.6} height={RINK.h} />
      <rect className="red" x={30.28} y={0} width={0.4} height={RINK.h} />
      <path className="redline" d={`M3.35 1V${RINK.h - 1}M57.61 1V${RINK.h - 1}`} />
      <path className="crease" d={`M3.35 ${mid - 1.83}A1.83 1.83 0 0 1 3.35 ${mid + 1.83}Z`} />
      <path className="crease" d={`M57.61 ${mid - 1.83}A1.83 1.83 0 0 0 57.61 ${mid + 1.83}Z`} />
      <path className="net" d={`M3.35 ${mid - 0.92}h-1.05v1.84h1.05M57.61 ${mid - 0.92}h1.05v1.84h-1.05`} />
      <circle className="blueline" cx={30.48} cy={mid} r={4.57} />
      <circle className="blue" cx={30.48} cy={mid} r={0.3} />
      {dots.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle className="redline" cx={x} cy={y} r={4.57} />
          <circle className="red" cx={x} cy={y} r={0.35} />
        </g>
      ))}
    </g>
  );
}

function Agent({ at, name, u }: { at: Pt; name: string; u: number }) {
  const w = (name.length * 7.6 + 20) * u;
  const h = 24 * u;
  const above = at.y > 48 * u;
  const x = clamp(at.x - w / 2, 4 * u, RINK.w - w - 4 * u);
  const y = above ? at.y - 42 * u : at.y + 18 * u;
  return (
    <g className="agent">
      <circle className="ring" cx={at.x} cy={at.y} r={12 * u} strokeWidth={3 * u} />
      <rect x={x} y={y} width={w} height={h} rx={4 * u} />
      <text x={x + w / 2} y={y + 16.5 * u} fontSize={13 * u} textAnchor="middle">
        {name}
      </text>
    </g>
  );
}

type SceneProps = {
  step: number;
  t: number;
  still: boolean;
  readings: Reading[];
  result: Result;
  marked: number[];
  onMove: (i: number, p: Pt) => void;
};

function Rink({ step, t, still, readings, result, marked, onMove }: SceneProps) {
  const [ref, width] = useWidth<SVGSVGElement>();
  const [drag, setDrag] = useState<number | null>(null);
  const u = RINK.w / width; // one screen pixel, in metres
  const bad = useMemo(() => new Set(result.rejected.map((r) => r.i)), [result]);
  const byIndex = useMemo(() => new Map(readings.map((r) => [r.i, r])), [readings]);

  const toRink = (e: React.PointerEvent): Pt => {
    const box = ref.current!.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - box.left) / box.width) * RINK.w, 0.8, RINK.w - 0.8),
      y: clamp(((e.clientY - box.top) / box.height) * RINK.h, 0.8, RINK.h - 0.8),
    };
  };

  const heroK = still ? N - 1 : ((t * HERO_RATE) / STEP_S) % (N + 3);
  const arrived = step === 1 ? t * ARRIVE : N;
  const scanned = step === 1 ? 0 : step === 2 ? t * SCAN : N;

  const segments = readings.slice(1).map((b, k) => {
    const a = readings[k];
    return { a, b, whole: result.speeds.has(b.i) };
  });

  // Where the working agent is standing.
  let agent: Pt | null = null;
  if (step === 1) agent = along(readings, clamp(arrived, 0, N - 1));
  if (step === 1 && arrived > N) agent = along(RAW, clamp(REPEATS[0] + (arrived - N) * 0.5, REPEATS[0], REPEATS[4]));
  if (step === 2) {
    const focus = drag ?? result.rejected[result.rejected.length - 1]?.i ?? readings.length - 1;
    agent = scanned < N ? along(readings, scanned) : byIndex.get(focus) ?? null;
  }
  if (step === 3 || step === 4) {
    const edge = result.missing.length ? result.missing[0] - 1 : result.rejected[result.rejected.length - 1]?.i ?? PEAK;
    agent = byIndex.get(result.top?.i ?? edge) ?? null;
  }

  return (
    <svg
      ref={ref}
      className={`ice${step === 2 ? " editable" : ""}`}
      viewBox={`0 0 ${RINK.w} ${RINK.h}`}
      role="img"
      aria-label="A hockey rink from above, showing one skater's path through a shift"
      onPointerDown={(e) => {
        if (step !== 2) return;
        const p = toRink(e);
        const near = readings
          .map((r) => ({ i: r.i, d: Math.hypot(r.x - p.x, r.y - p.y) }))
          .sort((a, b) => a.d - b.d)[0];
        if (!near || near.d > 20 * u) return;
        e.preventDefault();
        ref.current!.setPointerCapture(e.pointerId);
        setDrag(near.i);
      }}
      onPointerMove={(e) => drag !== null && onMove(drag, toRink(e))}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
    >
      <Markings />

      {step === 0 ? (
        <g>
          <path className="trail" strokeWidth={4 * u} d={line([...TRUTH.slice(0, Math.floor(heroK) + 1), along(TRUTH, heroK)])} />
          {TRUTH.filter((r) => r.i <= heroK).map((r) => (
            <circle key={r.i} className="dot ok" cx={r.x} cy={r.y} r={3.5 * u} strokeWidth={0} />
          ))}
          <circle className="skater" cx={along(TRUTH, heroK).x} cy={along(TRUTH, heroK).y} r={10 * u} strokeWidth={4 * u} />
        </g>
      ) : (
        <g>
          {segments.map(({ a, b, whole }) => {
            if (b.i >= arrived) return null;
            const checked = b.i < scanned;
            if (checked && !whole) return null;
            const kmh = result.speeds.get(b.i) ?? 0;
            const fast = step >= 3 && kmh > LIMIT && !result.withheld;
            const lit = marked.includes(b.i);
            return (
              <path
                key={b.i}
                className={`seg${checked ? " ok" : ""}${fast ? " fast" : ""}${lit ? " lit" : ""}`}
                strokeWidth={(lit ? 9 : fast ? 7 : checked ? 4 : 1.5) * u}
                d={line([a, b])}
              />
            );
          })}
          {readings.map((r) => {
            if (r.i >= arrived) return null;
            const checked = r.i < scanned;
            if (checked && bad.has(r.i)) {
              const k = 6 * u;
              return (
                <path
                  key={r.i}
                  className="reject"
                  strokeWidth={3.5 * u}
                  d={`M${r.x - k} ${r.y - k}L${r.x + k} ${r.y + k}M${r.x + k} ${r.y - k}L${r.x - k} ${r.y + k}`}
                />
              );
            }
            const pop = step === 1 ? 1 + 1.6 * clamp(1 - (arrived - r.i) / 4, 0, 1) : 1;
            return (
              <circle
                key={r.i}
                className={`dot ${checked ? "ok" : "raw"}${step === 1 && isFeet(r.i) ? " feet" : ""}`}
                cx={r.x}
                cy={r.y}
                r={(step === 2 ? 5 : 4) * u * pop}
                strokeWidth={2 * u}
              />
            );
          })}
          {step === 2 && readings.map((r) => <circle key={r.i} className="grab" cx={r.x} cy={r.y} r={14 * u} />)}
        </g>
      )}
      {agent && step < LAST_STEP && <Agent at={agent} name={AGENTS[step]} u={u} />}
    </svg>
  );
}

// ------------------------------------------------- the speed chart on the boards

function Boards({ step, t, still, result, marked, onMark }: Omit<SceneProps, "onMove" | "readings"> & { onMark: (i: number | null) => void }) {
  const [ref, width] = useWidth<SVGSVGElement>();
  const H = width < 500 ? 60 : 78;
  const base = H - 4;
  const w = width / (N - 1);
  const y = (kmh: number) => (kmh / 38) * (base - 12);
  const shown = step === 0 ? (still ? N : ((t * HERO_RATE) / STEP_S) % (N + 3)) : step === 1 ? 0 : step === 2 ? t * SCAN : N;
  const speeds = step === 0 ? CLEAN.speeds : result.speeds;
  const gaps: [number, number][] = [];
  for (let i = 1; i < N; i++) {
    if (speeds.has(i) || i >= shown) continue;
    const last = gaps[gaps.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else gaps.push([i, i]);
  }
  const one = marked.length === 1 ? marked[0] : null;
  const oneKmh = one === null ? undefined : speeds.get(one);
  return (
    <svg
      ref={ref}
      className="boards"
      viewBox={`0 0 ${width} ${H}`}
      height={H}
      role="img"
      aria-label="Speed through the shift, in half-second bars. Gaps are marked as having no number."
      onPointerMove={(e) => {
        if (step < 2) return;
        const box = e.currentTarget.getBoundingClientRect();
        onMark(clamp(Math.floor(((e.clientX - box.left) / box.width) * (N - 1)) + 1, 1, N - 1));
      }}
      onPointerLeave={() => onMark(null)}
    >
      <defs>
        <pattern id="nonumber" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" className="hatchbg" />
          <rect width="3" height="8" className="hatch" />
        </pattern>
      </defs>
      {gaps.map(([a, b]) => (
        <rect key={a} x={(a - 1) * w} y={22} width={(b - a + 1) * w} height={base - 22} fill="url(#nonumber)" />
      ))}
      {Array.from(speeds, ([i, kmh]) =>
        i < shown ? (
          <rect
            key={i}
            className={`bar${step >= 3 && kmh > LIMIT && !result.withheld ? " fast" : ""}${marked.includes(i) ? " lit" : ""}`}
            x={(i - 1) * w + 1}
            y={base - y(kmh)}
            width={Math.max(1, w - 2)}
            height={y(kmh)}
          />
        ) : null,
      )}
      {step === 1 &&
        TRUTH.filter((r) => r.i && r.i < t * ARRIVE).map((r) => (
          <rect key={r.i} className={`tick${isFeet(r.i) ? " feet" : ""}`} x={(r.i - 1) * w + 1} y={base - 14} width={Math.max(1, w - 2)} height={14} />
        ))}
      {(step === 3 || step === 4) && (
        <>
          <line className="limit" x1={0} x2={width} y1={base - y(LIMIT)} y2={base - y(LIMIT)} />
          <text className="limit" x={width - 8} y={base - y(LIMIT) + 16} textAnchor="end">
            flag above {LIMIT.toFixed(1)}
          </text>
        </>
      )}
      <text x={8} y={17}>
        {one !== null
          ? `${((one - 1) * STEP_S).toFixed(1)} s: ${oneKmh === undefined ? "no number" : `${oneKmh.toFixed(1)} km/h`}`
          : step === 1
            ? "Readings received"
            : "Speed through the shift"}
      </text>
    </svg>
  );
}

// ------------------------------------------------------------- the explainer

type Token = string | { value: string; from: number[]; says: string };

function explain(r: Result): Token[] {
  const all = Array.from(r.speeds.keys());
  const metres: Token = { value: `${Math.round(r.distance)} m`, from: all, says: `Added up from ${all.length} trusted half-seconds` };
  if (r.withheld || !r.top) {
    const lost = r.missing.length;
    return [
      "I can't give a top speed for this shift. ",
      ...(lost
        ? ([{ value: `${lost} readings`, from: [], says: "Counted against the readings we expected" }, " never arrived and "] as Token[])
        : []),
      { value: `${r.rejected.length}${lost ? "" : r.rejected.length === 1 ? " reading" : " readings"}`, from: [], says: "Counted from the checker's rejections" },
      ` ${r.rejected.length === 1 ? "was" : "were"} rejected. What I can support is that the skater covered at least `,
      metres,
      ".",
    ];
  }
  const { kmh, i } = r.top;
  const x = (r.kept.find((k) => k.i === i) ?? TRUTH[i]).x;
  const zone = x < 22.9 ? "defensive" : x > 37.9 ? "attacking" : "neutral";
  const over = Math.round((kmh / USUAL_TOP - 1) * 100);
  return [
    "Top speed was ",
    { value: `${kmh.toFixed(1)} km/h`, from: [i], says: "Distance between two readings, over half a second" },
    ", ",
    { value: `${Math.abs(over)}%`, from: [i], says: `Compared with the usual ${USUAL_TOP} km/h` },
    ` ${over >= 0 ? "above" : "below"} usual. It came `,
    { value: `${((i - 1) * STEP_S).toFixed(1)} s`, from: [i], says: "Timestamp of the reading before it" },
    ` into the shift, in the ${zone} zone. The skater covered at least `,
    metres,
    ".",
  ];
}

function Explainer({ result, t, onMark }: { result: Result; t: number; onMark: (from: number[]) => void }) {
  const tokens = useMemo(() => explain(result), [result]);
  const [says, setSays] = useState<string | null>(null);
  let spent = 0;
  const chars = t * 60;
  return (
    <div className="says">
      <p>
        {tokens.map((k, n) => {
          const text = typeof k === "string" ? k : k.value;
          const from = spent;
          spent += text.length;
          if (typeof k === "string") {
            const cut = clamp(Math.floor(chars - from), 0, text.length);
            return (
              <Fragment key={n}>
                {text.slice(0, cut)}
                <span className="unsaid">{text.slice(cut)}</span>
              </Fragment>
            );
          }
          const show = () => {
            onMark(k.from);
            setSays(k.says);
          };
          const hide = () => {
            onMark([]);
            setSays(null);
          };
          return (
            <button
              key={n}
              type="button"
              className={`figure${chars < spent ? " unsaid" : ""}`}
              onPointerEnter={show}
              onPointerLeave={hide}
              onFocus={show}
              onBlur={hide}
              onClick={show}
            >
              {text}
            </button>
          );
        })}
      </p>
      <p className="note">{chars < spent ? "Writing" : says ?? "Pick a highlighted figure to see its source"}</p>
    </div>
  );
}

// ------------------------------------------------------------- the scoreboard

function Score({ step, t, still, result, readings }: Omit<SceneProps, "marked" | "onMove">) {
  let label = "Top speed";
  let big = result.top ? result.top.kmh.toFixed(1) : "No number";
  let unit = result.top ? "km/h" : "";
  let note = result.withheld ?? "";

  if (step === 0) {
    const k = still ? PEAK : Math.min(N - 1, Math.max(1, Math.ceil(((t * HERO_RATE) / STEP_S) % (N + 3))));
    label = still ? "Top speed" : "Speed right now";
    big = CLEAN.speeds.get(k)!.toFixed(1);
    unit = "km/h";
    note = "Worked out live from the skater's position";
  } else if (step === 1) {
    const got = Math.min(readings.length, Math.floor(t * ARRIVE));
    const repeats = clamp(Math.floor((t * ARRIVE - N) / 2), 0, REPEATS.length);
    const last = readings[Math.max(0, got - 1)];
    label = "Readings kept";
    big = String(got);
    unit = "";
    note =
      got < readings.length
        ? isFeet(last.i)
          ? `${toFeet(last.x).toFixed(1)} ft becomes ${last.x.toFixed(1)} m`
          : `${last.x.toFixed(1)} m, already in metres`
        : `${repeats} repeats ignored`;
  } else if (step === 2) {
    if (t * SCAN < N) {
      label = "Checking";
      big = String(Math.min(N, Math.floor(t * SCAN)));
      unit = `of ${N}`;
      note = "";
    } else if (!note) {
      const n = result.rejected.length;
      note = `${n} ${n === 1 ? "reading" : "readings"} rejected. With no checks this would say ${Math.round(result.uncheckedTop)} km/h.`;
    }
  } else if (!note) {
    note = result.flagged
      ? `Flagged: ${Math.round((result.top!.kmh / USUAL_TOP - 1) * 100)}% above usual`
      : "Within the usual range, so no flag";
  } else if (step === 3) {
    note = "There's no trusted top speed to test, so no flag";
  }
  return (
    <div className={`score${big === "No number" ? " none" : ""}`}>
      <span>{label}</span>
      <strong>
        {big} {unit && <small>{unit}</small>}
      </strong>
      <span>{note}</span>
    </div>
  );
}

// ------------------------------------------------------------------ the tour

const CALLS = [
  { label: "Send out", done: "Sent out." },
  { label: "Rest a shift", done: "Rested for a shift." },
  { label: "Look again", done: "Holding for another look." },
];

function verdict(call: number, r: Result) {
  const basis = r.withheld
    ? "You decided knowing the top speed was missing, because the system said so instead of guessing."
    : r.flagged
      ? "You had a flag, the rule behind it and a source for every figure."
      : "Nothing was flagged, and you could see why.";
  return `${CALLS[call].done} ${basis}`;
}

export default function Tour() {
  const still = usePrefersStill();
  const track = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [t, finish] = useStepClock(step, still);
  const [edits, setEdits] = useState<Edits>({});
  const [marked, setMarked] = useState<number[]>([]);
  const [call, setCall] = useState<number | null>(null);

  const readings = useMemo(() => applyEdits(edits), [edits]);
  const result = useMemo(() => analyse(readings), [readings]);

  const goTo = useCallback(
    (n: number) => {
      const el = track.current;
      if (!el) return;
      const each = (el.offsetHeight - window.innerHeight) / LAST_STEP;
      window.scrollTo({ top: el.offsetTop + each * clamp(n, 0, LAST_STEP), behavior: still ? "auto" : "smooth" });
    },
    [still],
  );

  useEffect(() => {
    const read = () => {
      const el = track.current;
      if (!el) return;
      const each = (el.offsetHeight - window.innerHeight) / LAST_STEP;
      setStep(clamp(Math.round((window.scrollY - el.offsetTop) / each), 0, LAST_STEP));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = track.current;
      if (!el || window.scrollY > el.offsetTop + el.offsetHeight - window.innerHeight / 2) return;
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      goTo(step + by);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, step]);

  useEffect(() => setMarked([]), [step]);

  const change = (next: Edits) => {
    setEdits((old) => ({ ...old, ...next }));
    setCall(null);
    finish();
  };
  const knock = () => {
    // Aim at the fastest moment first, then work outwards.
    const order = [PEAK, PEAK + 9, PEAK - 6, PEAK + 14];
    const i = order.find((k) => !edits[k]) ?? PEAK;
    const p = TRUTH[i];
    change({ [i]: { x: p.x, y: p.y > RINK.h / 2 ? p.y - 9 : p.y + 9 } });
  };
  const drop = () => change(Object.fromEntries(Array.from({ length: 8 }, (_, k) => [PEAK - 4 + k, "missing" as const])));
  const edited = Object.keys(edits).length > 0;
  const lastReject = result.rejected[result.rejected.length - 1];
  const scene = { step, t, still, readings, result, marked };

  return (
    <section className="track" ref={track} aria-label="Interactive tour">
      <div className="stage">
        <nav className="stops" aria-label="Tour steps">
          {STOPS.map((s, i) => (
            <button key={s} type="button" aria-current={i === step ? "step" : undefined} className={i < step ? "past" : ""} onClick={() => goTo(i)}>
              {s}
            </button>
          ))}
        </nav>

        <div className="rink">
          <Rink {...scene} onMove={(i, p) => change({ [i]: p })} />
          <Boards {...scene} onMark={(i) => setMarked(i === null ? [] : [i])} />
        </div>

        <div className="deck">
          <div className="copy">
            {step === 0 ? <h1>{COPY[0].title}</h1> : <h2>{COPY[step].title}</h2>}
            <p>{COPY[step].body}</p>
          </div>

          <div className="act">
            {step === 2 && (
              <>
                <div className="row">
                  <button type="button" onClick={knock}>Knock one off</button>
                  <button type="button" onClick={drop}>Lose 4 seconds</button>
                  <button
                    type="button"
                    className="quiet"
                    disabled={!edited}
                    onClick={() => {
                      setEdits({});
                      setCall(null);
                    }}
                  >
                    Undo
                  </button>
                </div>
                <p className="note" aria-live="polite">
                  {result.missing.length
                    ? `Average speed is ${result.average.toFixed(1)} km/h. Counting the gaps as zero would make it ${result.averageWithZeros.toFixed(1)}.`
                    : lastReject && t * SCAN > N
                      ? `Last rejection: ${lastReject.why.charAt(0).toLowerCase()}${lastReject.why.slice(1)}.`
                      : ""}
                </p>
              </>
            )}
            {step === 4 && <Explainer result={result} t={t} onMark={setMarked} />}
            {step === 5 && (
              <>
                <div className="row">
                  {CALLS.map((c, i) => (
                    <button key={c.label} type="button" aria-pressed={call === i} onClick={() => setCall(i)}>
                      {c.label}
                    </button>
                  ))}
                </div>
                <p className="note" aria-live="polite">{call === null ? "" : verdict(call, result)}</p>
              </>
            )}
            {(step === 0 || step === 1 || step === 3) && (
              <div className="row">
                <button type="button" onClick={() => goTo(step + 1)}>
                  {step === 0 ? "Follow the shift" : `Next: ${STOPS[step + 1].toLowerCase()}`}
                </button>
                {step === 0 && <a href="#work">Skip to my work</a>}
              </div>
            )}
            {step === 0 && <p className="note">Scroll or use the arrow keys. The shift is invented and the agents are scripted, but the checks are real.</p>}
          </div>

          <Score {...scene} />
        </div>
      </div>
    </section>
  );
}
