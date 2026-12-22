# What to check in this repository

This is a personal portfolio site. Merging to `main` publishes it, so a mistake is public straight away.

- **Static export under `/portfolio`.** There is no server. Links to files in `public/` need the base path, or they work in development and break on the live site.
- **Personal details.** Flag phone numbers, home addresses, tokens, and anything about an employer's customers or internal systems.
- **Claims.** Numbers and statements about work should match their source in the code or a link. Flag a figure that can go stale without anyone noticing.
- **Live data.** The page calls GitHub's public API from the visitor's browser. It should still read well when a call fails or is rate limited.
- **Animation.** It should respect `prefers-reduced-motion`, stop when it is off screen, and never be the only way to get information.
- **Phones and keyboards.** Layout should hold at 375 pixels wide, and every control should work from the keyboard with a visible focus.
