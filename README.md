# Adam Tidball's portfolio

The source for **[adam-tidball.github.io/portfolio](https://adam-tidball.github.io/portfolio/)**. I built it with Claude Code.

[![I'm Adam, next to a waving stick man made of letters](public/share.png)](https://adam-tidball.github.io/portfolio/)

It's a single scrolling page: a Next.js static export on GitHub Pages, with no backend, API keys or animation library.

## How the interesting parts work

**The stick man.** He's drawn on a canvas out of tiny letters. [`field.ts`](src/home/field.ts) fills any painted shape with letters and repairs the ones your cursor knocks out. [`man.ts`](src/home/man.ts) holds his poses, and [`StickMan.tsx`](src/home/StickMan.tsx) decides what he does next. Try clicking on him.

**The pull request counter.** It shows how many AI-written pull requests have been merged on GitHub this year with no review. The page gets the total from GitHub's public search when you arrive, then estimates the seconds in between from a measured pace, because GitHub limits how often it can ask. It has known gaps: it finds agents by their default branch names, so it misses agents using other names and all private repositories. If GitHub doesn't answer, it carries on from the last total I measured. The details are in [`agents.ts`](src/home/agents.ts).

**The "active" note beside my GitHub link.** It reads my latest public activity from GitHub. It disappears after a quiet week, or if GitHub can't be reached. See [`activity.ts`](src/home/activity.ts).

The page follows your light or dark setting, and the animations hold still if you've asked your device to reduce motion.

## Run it

You'll need Node.js 18.17 or newer.

```bash
npm ci
npm run dev      # http://localhost:3000
npm run lint
npm run build    # writes the static site to out/
```

The words on the page are in [`Home.tsx`](src/home/Home.tsx) and the styles are in [`home.css`](src/home/home.css). Merging to `main` [builds and deploys the site](.github/workflows/deploy.yml).

Every pull request is [linted and built](.github/workflows/ci.yml), and [Claude reviews it](.github/workflows/review.yml) against [these notes](REVIEW.md).

## Contact

[LinkedIn](https://www.linkedin.com/in/adam-tidball-146117202/) or [abtidball@gmail.com](mailto:abtidball@gmail.com)
