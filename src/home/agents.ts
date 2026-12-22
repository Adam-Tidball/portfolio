/**
 * How many AI-written pull requests have been merged on GitHub with no review
 * since the start of 2026.
 *
 * GitHub's public search gives the total once, when someone arrives. It allows
 * about ten searches a minute, so the seconds in between are an estimate: the
 * total carries on at the average pace since the measurement below.
 *
 * Pull requests are matched by the branch names coding agents use by default.
 * Agents on other branch names, and private repositories, are missed.
 */

export type Total = { count: number; at: number; perSecond: number };

/** Measured by hand. The pace is 1,364,715 over the week of 14 to 20 December. */
export const MEASURED: Total = {
  count: 22_990_617,
  at: Date.parse("2026-12-22T05:20:02Z"),
  perSecond: 1_364_715 / (7 * 86_400),
};

const AGENTS = ["claude", "codex", "cursor", "copilot"];
const QUERY = "is:pr is:merged review:none merged:>=2026-01-01";
const CACHE = "agent-total";
const DAY = 86_400_000;
const FRESH = 10 * 60_000;

/** The total at a moment, carried forward from when it was counted. */
export const at = (t: Total, now: number) => t.count + Math.max(0, Math.floor(((now - t.at) / 1000) * t.perSecond));

export async function countAgents(now = Date.now()): Promise<Total> {
  try {
    const kept = JSON.parse(localStorage.getItem(CACHE) ?? "null");
    if (kept && now - kept.at < FRESH) return kept;
  } catch {}
  try {
    const q = `${QUERY} (${AGENTS.map((a) => `head:${a}/`).join(" OR ")})`;
    const params = new URLSearchParams({ q, per_page: "1", advanced_search: "true" });
    const r = await fetch(`https://api.github.com/search/issues?${params}`);
    if (!r.ok) return MEASURED;
    const { total_count: count, incomplete_results: partial } = await r.json();
    // Pull requests can be deleted, but a big drop means the answer is wrong.
    if (partial || !(count > MEASURED.count * 0.95)) return MEASURED;
    const elapsed = now - MEASURED.at;
    const pace = (count - MEASURED.count) / (elapsed / 1000);
    const total = { count, at: now, perSecond: elapsed > 7 * DAY && pace > 0 ? pace : MEASURED.perSecond };
    try {
      localStorage.setItem(CACHE, JSON.stringify(total));
    } catch {}
    return total;
  } catch {
    return MEASURED;
  }
}

/** One search per agent: github.com's search page doesn't take the combined one. */
export const PROOF = AGENTS.map((a) => ({
  name: a[0].toUpperCase() + a.slice(1),
  url: `https://github.com/search?${new URLSearchParams({ q: `${QUERY} head:${a}/`, type: "pullrequests" })}`,
}));
