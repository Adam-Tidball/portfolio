const EMAIL = "abtidball@gmail.com";
const GITHUB = "https://github.com/Adam-Tidball";
const LINKEDIN = "https://www.linkedin.com/in/adam-tidball-146117202/";

const OPENSPORT = [
  {
    title: "Getting the data in",
    body: "I build and maintain pipelines that pull performance data from third-party APIs into one consistent form. Different sources describe the same thing in different ways, so I settle on one definition early and convert at the edge.",
  },
  {
    title: "Catching what's wrong with it",
    body: "I design automated checks for data that is missing, partial or implausible, so it gets caught before it reaches a coach. When there's a gap, the reason is given in plain language.",
  },
  {
    title: "Turning it into something useful",
    body: "I develop rule-based alerts and automated summaries that people can trace and question. A person makes the decision, and the software gives them the evidence.",
  },
  {
    title: "Shipping it",
    body: "I work across Python and Node.js services, SQL and NoSQL databases, and React and TypeScript interfaces. I also review code, triage issues and help take releases through to production.",
  },
];

const AI = [
  {
    title: "At work, every day",
    body: "I use Claude Code to review changes, build new features and take on whole projects. The standard for what ships stays the same: small changes, careful review, and a new test has to fail without the fix before I trust it passing.",
  },
  {
    title: "This website",
    body: "I planned and built it with Claude. The first version was an animated hockey rink. It was interactive, but it didn't mean anything, so I threw it out and started again from the content.",
  },
  {
    title: "A Minecraft server",
    body: "I used AI to set up a server for me and my friends to play on. It's the least serious thing on this page.",
  },
];

const BELIEFS = [
  ["Missing is not the same as zero.", "Treating it as zero gives an answer that looks valid and is wrong."],
  ["No number beats a wrong number.", "Say what's missing and why, in words the reader would use."],
  ["Rules decide, AI explains.", "I like clear rules for deciding that something happened, and AI for helping a person interpret it. Any figure in generated text gets checked against the source."],
  ["Running it twice should change nothing.", "Jobs get retried, so processing a record again has to give the same result."],
];

const EARLIER = [
  { when: "2023", what: "BC Investment Management Corp.", detail: "Technology co-op. Helped people with technical and configuration problems as part of the service desk team." },
  { when: "2022", what: "NFTs For Charity", detail: "Founder, as an entrepreneurial co-op. Generated 5,000 artworks from a local artist's components and built the project's website. The collection hasn't been minted. Won the PitchIt competition that March." },
  { when: "2021", what: "Wenco International Mining Systems", detail: "Software engineering co-op. Tested fleet management software, wrote automated test cases and documented its message bus." },
  { when: "2019 to 2024", what: "University of Victoria", detail: "Bachelor of Software Engineering, focused on data mining, AI and machine learning. Discussed AI safety papers every week with the AI Safety Club." },
];

const TOOLS = [
  ["Languages", "Python, TypeScript, JavaScript, SQL"],
  ["Services and interfaces", "FastAPI, Node.js, Express, React"],
  ["Data", "PostgreSQL, MySQL, MongoDB, Redis"],
  ["Cloud and delivery", "Google Cloud, Docker, Terraform, GitHub Actions"],
  ["Testing", "pytest, Jest, Vitest, end-to-end"],
];

export default function Home({ base }: { base: string }) {
  const resume = `${base}/resumes/adam-tidball-resume.pdf`;
  return (
    <div className="home">
      <header className="top">
        <a className="name" href="#top">Adam Tidball</a>
        <nav aria-label="Sections">
          <a href="#work">Work</a>
          <a href="#ai">AI</a>
          <a href="#projects">Projects</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <h1>I&apos;m a software engineer who builds things people can trust, with AI in the loop every day.</h1>
          <div className="lead">
            <p>
              I work on a sports performance platform at OpenSport, from the data coming in to the screen a coach reads.
              I use Claude Code daily to review, build and ship.
            </p>
            <p className="links">
              <a href={resume}>Resume</a>
              <a href={GITHUB}>GitHub</a>
              <a href={LINKEDIN}>LinkedIn</a>
            </p>
          </div>
        </section>

        <section className="split" id="work">
          <div className="side">
            <h2>OpenSport</h2>
            <p>December 2024 to present</p>
          </div>
          <div>
            <p className="big">
              My job is to make sure the numbers a coach sees are right, and that when the data isn&apos;t good enough,
              the software says so.
            </p>
            <div className="pairs">
              {OPENSPORT.map((s) => (
                <div key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="ai" id="ai">
          <h2>How I work with AI</h2>
          <div className="three">
            {AI.map((s) => (
              <div key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="split">
          <div className="side">
            <h2>What I&apos;ve come to believe</h2>
          </div>
          <dl className="beliefs">
            {BELIEFS.map(([claim, why]) => (
              <div key={claim}>
                <dt>{claim}</dt>
                <dd>{why}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="split" id="projects">
          <div className="side">
            <h2>Marketplace recommender</h2>
            <p>University of Victoria, team of 12</p>
            <p><a href="https://github.com/matt-lebl/uvic-marketplace">See the code</a></p>
          </div>
          <div>
            <p className="big">I built the part of a campus marketplace that works out what you might want to see next.</p>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimised in the static export */}
              <img
                src={`${base}/marketplace/recommender_flow_v2.JPG`}
                width={1450}
                height={607}
                alt="A user's interaction scores are multiplied by each item's vector and added up to make one taste vector for that user"
              />
              <figcaption>Each user becomes a point in the same space as the items they&apos;ve interacted with.</figcaption>
            </figure>
            <p>
              Every listing&apos;s description becomes a vector. A user&apos;s interactions weight those vectors
              into a single taste vector, and the nearest listings are the recommendations. I built it in Python with
              PyTorch, as one of several Docker services that talk over REST APIs.
            </p>
          </div>
        </section>

        <section className="split">
          <div className="side">
            <h2>Before that</h2>
          </div>
          <ol className="earlier">
            {EARLIER.map((e) => (
              <li key={e.what}>
                <span>{e.when}</span>
                <div>
                  <h3>{e.what}</h3>
                  <p>{e.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="split">
          <div className="side">
            <h2>Tools I use</h2>
          </div>
          <dl className="tools">
            {TOOLS.map(([kind, list]) => (
              <div key={kind}>
                <dt>{kind}</dt>
                <dd>{list}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer id="contact">
        <h2>Hiring, or have something to build?</h2>
        <a className="email" href={`mailto:${EMAIL}`}>{EMAIL}</a>
        <p>I&apos;m in Vancouver, BC. Away from a screen I play hockey, golf and chess.</p>
        <p className="links">
          <a href={resume}>Resume</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </p>
      </footer>
    </div>
  );
}
