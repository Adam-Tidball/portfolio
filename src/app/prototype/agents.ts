/**
 * How many AI-written pull requests were merged on GitHub with no review.
 *
 * Counted by GitHub's public search over the last seven full days (UTC). Pull
 * requests are matched by the branch names coding agents use by default, so
 * this is a floor: agents working on other branch names are missed, and so are
 * private repositories.
 */

export type Count = {
  unreviewed: number;
  merged: number;
  /** The same two counts for every pull request, as a yardstick. */
  allUnreviewed: number;
  allMerged: number;
  from: string;
  to: string;
};

/** Measured on 22 December 2026. Shown until fresh numbers arrive, or if they don't. */
export const MEASURED: Count = {
  unreviewed: 1_364_715,
  merged: 1_394_320,
  allUnreviewed: 7_898_858,
  allMerged: 8_693_562,
  from: "2026-12-14",
  to: "2026-12-20",
};

const AGENTS = "(head:claude/ OR head:codex/ OR head:cursor/ OR head:copilot/)";
const CACHE = "agent-count";
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const NONE = "review:none";
const query = (from: string, to: string, ...more: string[]) => ["is:pr is:merged", `merged:${from}..${to}`, ...more].join(" ");

async function total(q: string): Promise<number> {
  const params = new URLSearchParams({ q, per_page: "1", advanced_search: "true" });
  const r = await fetch(`https://api.github.com/search/issues?${params}`);
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  const body = await r.json();
  if (body.incomplete_results || !body.total_count) throw new Error("GitHub gave a partial count");
  return body.total_count;
}

/** The last seven full days. Falls back to the measured week if anything looks off. */
export async function countAgents(now = Date.now()): Promise<Count> {
  const to = day(now - 86_400_000);
  const from = day(now - 7 * 86_400_000);
  try {
    const kept = JSON.parse(localStorage.getItem(CACHE) ?? "null");
    if (kept?.to === to) return kept;
  } catch {}
  try {
    const [unreviewed, merged, allUnreviewed, allMerged] = await Promise.all([
      total(query(from, to, NONE, AGENTS)),
      total(query(from, to, AGENTS)),
      total(query(from, to, NONE)),
      total(query(from, to)),
    ]);
    if (unreviewed > merged || merged > allMerged) return MEASURED;
    const count = { unreviewed, merged, allUnreviewed, allMerged, from, to };
    try {
      localStorage.setItem(CACHE, JSON.stringify(count));
    } catch {}
    return count;
  } catch {
    return MEASURED;
  }
}

/** The same search on github.com, so anyone can check the number. */
export const proof = (c: Count) =>
  `https://github.com/search?${new URLSearchParams({ q: query(c.from, c.to, NONE, AGENTS), type: "pullrequests" })}`;
