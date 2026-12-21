import Tour from "./Tour";

const RESUME = "https://adam-tidball.github.io/portfolio/resumes/adam-tidball-resume.pdf";

export default function Prototype() {
  return (
    <main className="proto">
      <header className="masthead">
        <strong>Adam Tidball</strong>
        <div>
          <a href="#work">Work</a>
          <a href={RESUME}>Resume</a>
        </div>
      </header>
      <Tour />
      <section className="after" id="work">
        <h2>The rest of the site goes here</h2>
        <p>
          This is a prototype of the opening. My OpenSport work, the marketplace recommender and how I use AI every day
          will follow in this space.
        </p>
        <ul>
          <li><a href={RESUME}>Resume</a></li>
          <li><a href="https://github.com/Adam-Tidball">GitHub</a></li>
          <li><a href="https://www.linkedin.com/in/adam-tidball-146117202/">LinkedIn</a></li>
        </ul>
      </section>
    </main>
  );
}
