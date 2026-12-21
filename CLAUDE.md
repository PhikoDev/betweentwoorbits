# betweentwoorbits

A web app that draws the picture a person's ruling planet and Earth trace in space, starting from the real planetary positions on their birthday. Free to watch and share, paid as a digital download or print.

Sister product of **betweensunandmoon** (astrology web app). It shares that brand's look: light, airy, "like in heaven", light violet, fine-line art. No colourful low-poly, no generic "AI" look (avoid Fraunces/Manrope-style defaults; pick a refined serif for display and a clean grotesk for UI).

## Read first
- `docs/SPEC.md` is the full build spec: sign mapping, rendering rules, pages, data and the API.
- `reference/prototype.py` is the visual reference for all 12 drawings (simplified maths). Run `python3 reference/prototype.py 1992-06-14`.
- `reference/images/` holds the expected look per sign. `REJECTED_neptune_fan.png` shows why the modern outer rulers are not used.

## Stack
- Nuxt 3 + TypeScript, Vue SFCs with `<script setup>`
- `astronomy-engine` (npm) for all planetary positions. Never hand-rolled circular orbits in production.
- Canvas 2D for the live animation, and SVG generated from the same geometry for print files
- Nitro server routes for print-file and share-video rendering (headless: `@napi-rs/canvas` for frames + ffmpeg for MP4)
- Stripe Checkout for payment; print on demand via Gelato or Prodigi API (behind an adapter interface)
- Deploy on Vercel (or Netlify). Store orders in a small Postgres/SQLite (Drizzle)

## Architecture rule
One pure module, `lib/orbits/`, turns `(sign, birthDate, mode, durationYears)` into geometry (`{ thin: Segment[], bold: Segment[], first: Segment, bounds }`). It has no DOM and no framework code, so the browser animation, the SVG export, the video renderer and the CLI all use it. Every other part consumes that geometry.

## Commands (create these)
- `pnpm dev`: run the site
- `pnpm render <sign|all> <YYYY-MM-DD> [--since-birth] [--format png|svg|mp4]`: CLI used for social content
- `pnpm test`: unit tests for `lib/orbits` (sign lookup at cusp dates, segment counts, determinism)

## Build order
1. `lib/orbits` + CLI + tests. Check the output against `reference/images` before doing anything else.
2. Landing/scrollytelling page with birthday input, then the animated reveal and share video download.
3. Digital download checkout (Stripe), with the file emailed and offered for download.
4. Print on demand: mock-ups, formats and order forwarding.
5. Couples mode (two birthdays, two planets).

## Conventions
- Accuracy matters: astronomy claims in copy must be true. The Venus pattern is approximate and slowly turns; say "drawn from the real sky on your birthday", not "no two shapes alike".
- The sign comes from the Sun's real tropical longitude, not fixed date ranges (see SPEC §2). On the day the Sun changes sign the form asks for the sign, or time and place of birth.
- Do not store birthdates longer than needed for an order. No account needed for the free flow.
- Keep line weight, alpha and colours in one theme file; print and screen share it.
