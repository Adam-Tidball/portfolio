import type { ReactNode } from "react";
import Counter from "./Counter";
import Shipped from "./Shipped";
import StickMan from "./StickMan";

const EMAIL = "abtidball@gmail.com";
const GITHUB = "https://github.com/Adam-Tidball";
const LINKEDIN = "https://www.linkedin.com/in/adam-tidball-146117202/";

// ------------------------------------------------------------ small pictures

/** Speed over time, with a gap. The red line is what filling it with zeros would show. */
function GapArt() {
  return (
    <svg viewBox="0 0 640 400" aria-hidden="true">
      <path className="zero" d="M262 150L274 330H398L410 118" />
      <path className="real" d="M0 262C50 250 70 206 120 214S200 168 262 150M410 118C460 92 486 150 530 158S600 196 640 184" />
      <circle cx="262" cy="150" r="9" />
      <circle cx="410" cy="118" r="9" />
      <text x="336" y="364" textAnchor="middle">Filled with zeros: wrong</text>
      <text className="on" x="336" y="96" textAnchor="middle">Left blank: honest</text>
    </svg>
  );
}

function NearestArt() {
  const dots = [[18, 22], [80, 16], [86, 78], [14, 84], [30, 62], [62, 30], [70, 60], [40, 34], [55, 88]];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {[[62, 30], [70, 60], [40, 34]].map(([x, y]) => (
        <path key={x} d={`M52 48L${x} ${y}`} stroke="#fff" strokeWidth="2" />
      ))}
      {dots.map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill="#fff" opacity={[62, 70, 40].includes(x) ? 1 : 0.4} />
      ))}
      <circle cx="52" cy="48" r="8" fill="#ffd21f" />
    </svg>
  );
}

function BlockArt() {
  const px = (x: number, y: number, c: string) => <rect key={`${x}-${y}`} x={20 + x * 10} y={20 + y * 10} width="10.2" height="10.2" fill={c} />;
  const rows = ["gggggg", "gdgggd", "dddsdd", "dsdddd", "ddddsd", "dddddd"];
  const colour: Record<string, string> = { g: "#5fa83b", d: "#86583a", s: "#6b442b" };
  return (
    <svg viewBox="0 0 100 100" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) => r.split("").map((c, x) => px(x, y, colour[c])))}
    </svg>
  );
}

// ------------------------------------------------------------------- content

type Item = { title: string; note: string; tone: string; art: ReactNode; href?: string };

const projects = (base: string): Item[] => [
  {
    title: "A recommender that turns every shopper into a point in space",
    note: "UVic marketplace, team of 12. Python, PyTorch, Docker",
    tone: "blue",
    art: <NearestArt />,
    href: "https://github.com/matt-lebl/uvic-marketplace",
  },
  {
    title: "A Minecraft server for my friends, set up with AI",
    note: "The least serious thing here",
    tone: "sky",
    art: <BlockArt />,
  },
  {
    title: "5,000 bears, generated from one artist's drawings",
    note: "NFTs For Charity, 2022. Founder. Never minted",
    tone: "bear",
    // eslint-disable-next-line @next/next/no-img-element -- images are unoptimised in the static export
    art: <img src={`${base}/NFTs/4983.webp`} alt="" width={800} height={800} />,
  },
];

const RULES = [
  ["Missing isn't zero", "Zero looks valid, and it's wrong. A gap should look like a gap."],
  ["Rules decide, AI explains", "Any figure in generated text gets checked against its source."],
  ["Twice is the same as once", "Jobs get retried. Running one again should change nothing."],
  ["Fail first, then pass", "I don't trust a new test until I've seen it fail without the fix."],
];

const PATH = [
  ["2024 to now", "OpenSport", "Pipelines, data checks, services and interfaces for a sports performance platform"],
  ["2023", "BC Investment Management Corp.", "Technology co-op on the service desk"],
  ["2022", "NFTs For Charity", "Founder. Won the PitchIt competition the same year"],
  ["2021", "Wenco Mining Systems", "Software engineering co-op. Automated tests and message bus documentation"],
  ["2019 to 2024", "University of Victoria", "Bachelor of Software Engineering. Data mining, AI and machine learning"],
];

function Project({ item }: { item: Item }) {
  const inner = (
    <>
      <span className={`thumb ${item.tone}`}>{item.art}</span>
      <strong>
        {item.title}
        {item.href && <i aria-hidden="true"> ↗</i>}
      </strong>
      <small>{item.note}</small>
    </>
  );
  return <li>{item.href ? <a href={item.href}>{inner}</a> : inner}</li>;
}

export default function Home({ base, offline }: { base: string; offline?: boolean }) {
  const resume = `${base}/resumes/adam-tidball-resume.pdf`;
  const mail = (subject: string) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
  return (
    <div className="home">
      <div className="hero" id="top">
        <header>
          <a href="#top">Adam Tidball</a>
          <nav aria-label="Sections">
            <a href="#work">Work</a>
            <a href="#ai">AI</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>
        </header>
        <div className="hello">
          <h1>
            <span className="name">I&apos;m Adam</span>{" "}
            <span className="what">A software engineer building systems with AI that people can trust.</span>
          </h1>
          <StickMan />
        </div>
        <dl>
          <div>
            <dt>Now</dt>
            <dd>Building a sports performance platform at OpenSport</dd>
          </div>
          <div>
            <dt>Every day</dt>
            <dd>Reviewing, building and shipping with Claude Code</dd>
          </div>
          <div>
            <dt>Elsewhere</dt>
            <dd>
              <a href={resume}>Resume</a> <a href={GITHUB}>GitHub{!offline && <Shipped />}</a> <a href={LINKEDIN}>LinkedIn</a>
            </dd>
          </div>
        </dl>
      </div>

      <main>
        <section id="work">
          <h2>Work</h2>
          <article className="lead">
            <div className="poster">
              <GapArt />
            </div>
            <div>
              <h3>At OpenSport, when the data isn&apos;t good enough, the software says so</h3>
              <p>
                I work on the data behind a sports performance platform: bringing it in from third-party APIs, catching
                what&apos;s missing or implausible, and building the alerts, services and screens on top. A coach makes
                the call. My job is to make sure the number they&apos;re looking at is right.
              </p>
              <p className="soft">Python, TypeScript, Node.js, React, PostgreSQL, MongoDB, Google Cloud, Terraform</p>
            </div>
          </article>
          <h3 className="label">Projects</h3>
          <ul className="projects">
            {projects(base).map((item) => (
              <Project key={item.title} item={item} />
            ))}
          </ul>
        </section>

        <section id="ai" className="band">
          <h2>AI</h2>
          <Counter offline={offline} />
          <p className="say">Anyone can ship code with AI now. My job is making sure it&apos;s right.</p>
          <ol className="rules">
            {RULES.map(([rule, why]) => (
              <li key={rule}>
                <h3>{rule}</h3>
                <p>{why}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="about">
          <h2>About</h2>
          <div className="about">
            <p className="say">
              I live in Vancouver, I studied software engineering at UVic, and when I&apos;m not building
              something I&apos;m playing hockey, golf or chess.
            </p>
            <ol className="path">
              {PATH.map(([when, where, what]) => (
                <li key={where}>
                  <span>{when}</span>
                  <div>
                    <strong>{where}</strong>
                    <p>{what}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer id="contact">
        <h2>Contact</h2>
        <a className="email" href={`mailto:${EMAIL}`}>{EMAIL}</a>
        <ul>
          <li><a href={mail("Full-time role")}>Hiring for a role <i aria-hidden="true">↗</i></a></li>
          <li><a href={mail("Freelance project")}>A freelance project <i aria-hidden="true">↗</i></a></li>
          <li><a href={LINKEDIN}>LinkedIn <i aria-hidden="true">↗</i></a></li>
          <li><a href={resume}>Resume <i aria-hidden="true">↗</i></a></li>
        </ul>
      </footer>
    </div>
  );
}
