/**
 * Adam's latest public work, read live from GitHub in the visitor's browser.
 *
 * GitHub only shows public repositories here, allows 60 unauthenticated
 * requests an hour per visitor, and can take from 30 seconds to 6 hours to list
 * an event. The site's own commits are not delayed, so both are read and the
 * newer one wins.
 */

const USER = "Adam-Tidball";
const SITE = `${USER}/portfolio`;
const API = "https://api.github.com";
const KEEP_MS = 5 * 60_000;
const CACHE = "activity";

export type Activity = { at: string; did: string; title: string; repo: string; url: string };

/** After this long the hero stops counting and shows a name instead. */
export const QUIET_MS = 7 * 86_400_000;

type Event = {
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    action?: string;
    head?: string;
    pull_request?: { number: number; title?: string; html_url?: string; merged?: boolean };
  };
};
type Commit = { sha: string; html_url: string; commit: { message: string; committer: { date: string } } };

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${API}${path}`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  return r.json();
}

/** A commit's first line, or the pull request's own title for a merge. */
function headline(message: string) {
  const lines = message.split("\n").map((l) => l.trim()).filter(Boolean);
  return (/^Merge pull request/.test(lines[0]) && lines[1]) || lines[0] || "Update";
}

function fromCommit(c: Commit, repo: string, at = c.commit.committer.date): Activity {
  return { at, did: "Last commit", title: headline(c.commit.message), repo, url: c.html_url };
}

async function fromEvents(): Promise<Activity | null> {
  const events = await get<Event[]>(`/users/${USER}/events/public?per_page=30`);
  for (const e of events) {
    const repo = e.repo.name;
    const { action, pull_request: pr, head } = e.payload;
    if (e.type === "PullRequestEvent" && pr && ["opened", "closed", "merged"].includes(action ?? "")) {
      // Newer events leave out the title, so ask for it.
      const full = pr.title ? pr : await get<NonNullable<typeof pr>>(`/repos/${repo}/pulls/${pr.number}`);
      const merged = action === "merged" || (action === "closed" && full.merged);
      if (action === "closed" && !merged) continue;
      return {
        at: e.created_at,
        did: merged ? "Last merge" : "Last pull request",
        title: full.title ?? `#${pr.number}`,
        repo,
        url: full.html_url ?? `https://github.com/${repo}/pull/${pr.number}`,
      };
    }
    if (e.type === "PushEvent" && head) {
      return fromCommit(await get<Commit>(`/repos/${repo}/commits/${head}`), repo, e.created_at);
    }
  }
  return null;
}

async function fromSite(): Promise<Activity | null> {
  const [latest] = await get<Commit[]>(`/repos/${SITE}/commits?per_page=1`);
  return latest ? fromCommit(latest, SITE) : null;
}

/** The newest activity, or null if GitHub can't be reached or has nothing. */
export async function latestActivity(): Promise<Activity | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(CACHE) ?? "null");
    if (kept && Date.now() - kept.saved < KEEP_MS) return kept.activity;
  } catch {}
  const found = (await Promise.allSettled([fromEvents(), fromSite()]))
    .flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const activity = found[0] ?? null;
  try {
    if (activity) sessionStorage.setItem(CACHE, JSON.stringify({ saved: Date.now(), activity }));
  } catch {}
  return activity;
}

export function ago(at: string, now = Date.now()) {
  const min = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}
