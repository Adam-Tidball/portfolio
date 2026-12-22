import { Activity, QUIET_MS, ago } from "./activity";

/**
 * What the big letters say, and why.
 *
 * Each line has a condition and the first unused match wins, so the order here
 * is the order of priority. Everything is decided in the visitor's browser.
 */

export type Topic = "opensport" | "recommender" | "website" | "minecraft" | "bears" | "ai" | "about";

export type Visitor = {
  now: number;
  /** Visitor's local hour, 0 to 23. */
  hour: number;
  fromLinkedIn: boolean;
  returning: boolean;
  /** They ran a cursor through the letters. */
  poked: boolean;
  /** Seconds spent on each part of the page. */
  dwell: Partial<Record<Topic, number>>;
  activity: Activity | null;
};

export type Line = { id: string; big: string; say: string; link?: { text: string; href: string } };

const LINKEDIN = "https://www.linkedin.com/in/adam-tidball-146117202/";
const connect = { text: "Connect on LinkedIn", href: LINKEDIN };
const email = { text: "Email me", href: "mailto:abtidball@gmail.com" };

/** Seconds on something before it counts as interest. */
export const INTERESTED = 5;

const ABOUT: Record<Topic, Omit<Line, "id">> = {
  opensport: { big: "ask me more", say: "OpenSport caught your eye. I can't show the code, but I can talk through the problems.", link: connect },
  recommender: { big: "see the code", say: "You stopped at the recommender. It's all public.", link: { text: "Open the repo", href: "https://github.com/matt-lebl/uvic-marketplace" } },
  website: { big: "look inside", say: "Curious how this site works? The code is public.", link: { text: "Open the repo", href: "https://github.com/Adam-Tidball/portfolio" } },
  minecraft: { big: "you play too?", say: "The Minecraft server got your attention. Tell me what you're building.", link: connect },
  bears: { big: "nice bear", say: "There are 5,000 of them, and none were ever minted.", link: connect },
  ai: { big: "ask me how", say: "You read the AI part closely. I'm happy to talk through how I work with it.", link: connect },
  about: { big: "say hello", say: "Now you know a bit about me. I'd like to know about you.", link: connect },
};

/** What they spent longest on, if anything held them. */
export function favourite(v: Visitor): Topic | null {
  const [best] = (Object.entries(v.dwell) as [Topic, number][]).sort((a, b) => b[1] - a[1]);
  return best && best[1] >= INTERESTED ? best[0] : null;
}

function greeting(v: Visitor): Line {
  if (v.returning) return { id: "hello", big: "welcome back", say: "Good to see you again.", link: { text: "Jump to my work", href: "#work" } };
  if (v.fromLinkedIn) return { id: "hello", big: "hi, LinkedIn", say: "Thanks for clicking through. This is the longer version." };
  const big = v.hour < 5 ? "up late?" : v.hour < 12 ? "good morning" : v.hour < 18 ? "good afternoon" : "good evening";
  return { id: "hello", big, say: "Welcome. Have a look around." };
}

/** The lines that apply to this visitor at the top of the page, best first. */
export function linesFor(v: Visitor): Line[] {
  const top = favourite(v);
  const a = v.activity;
  const lines: (Line | false | null)[] = [
    greeting(v),
    v.poked && { id: "poked", big: "it heals", say: "Knock the letters out and they repair themselves. I like software that does that." },
    top && { id: `about-${top}`, ...ABOUT[top] },
    a && v.now - Date.parse(a.at) < QUIET_MS && { id: "shipped", big: ago(a.at, v.now), say: `${a.did}, live from GitHub.`, link: { text: a.title, href: a.url } },
    { id: "work", big: "see my work", say: "It starts just below.", link: { text: "Take me there", href: "#work" } },
    { id: "connect", big: "let's connect", say: "I'm always up for talking about software and AI.", link: connect },
  ];
  return lines.filter((l): l is Line => !!l);
}

/** The next line: the best one not said yet, then round again without the greeting. */
export function nextLine(v: Visitor, said: string[]): Line {
  const lines = linesFor(v);
  const fresh = lines.find((l) => !said.includes(l.id));
  if (fresh) return fresh;
  const loop = lines.filter((l) => l.id !== "hello" && l.id !== "poked");
  const last = loop.findIndex((l) => l.id === said[said.length - 1]);
  return loop[(last + 1) % loop.length];
}

/** The closing line at the bottom of the page. */
export function closing(v: Visitor): Line {
  const top = favourite(v);
  if (top) return { id: `end-${top}`, ...ABOUT[top] };
  return { id: "end", big: "let's talk", say: "You made it to the end. Hiring, building something, or just curious?", link: email };
}
