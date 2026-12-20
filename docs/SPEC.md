# Build spec – betweentwoorbits

## 1. Concept
User enters a birthday. We find their sun sign, its traditional ruling planet, and whether it is a day or night sign. Then we draw that planet's dance with Earth, starting at the real positions on the birthday, and animate it line by line.

## 2. Sign mapping (fixed – do not change without new reference images)

| Sign | Dates (MVP) | Body | Mode | Cycle (years) | Sample step (days) |
|---|---|---|---|---|---|
| Aries | 21 Mar – 19 Apr | Mars | day | 15 | 6 |
| Taurus | 20 Apr – 20 May | Venus | night | 8 | 2 |
| Gemini | 21 May – 20 Jun | Mercury | day | 6.3 | 1.5 |
| Cancer | 21 Jun – 22 Jul | Moon | sunmoon (Moon outer) | 1 | 1 |
| Leo | 23 Jul – 22 Aug | Sun | sunmoon (Sun outer) | 1 | 1 |
| Virgo | 23 Aug – 22 Sep | Mercury | night | 6.3 | 1 |
| Libra | 23 Sep – 22 Oct | Venus | day | 8 | 4 |
| Scorpio | 23 Oct – 21 Nov | Mars | night | 15 | 3 |
| Sagittarius | 22 Nov – 21 Dec | Jupiter | day | 12 | 8 |
| Capricorn | 22 Dec – 19 Jan | Saturn | night | 29.5 | 6 |
| Aquarius | 20 Jan – 18 Feb | Saturn | day | 29.5 | 12 |
| Pisces | 19 Feb – 20 Mar | Jupiter | night | 12 | 4 |

Later: compute the exact sun sign from the Sun's ecliptic longitude at the birth moment (needs time + timezone on cusp days). If the birthday is a cusp day and no time is given, let the user pick.

## 3. Drawing modes (all positions from astronomy-engine, ecliptic plane, x/y only)
- **day** (heliocentric): every `step` days, one segment from Earth's heliocentric position to the planet's heliocentric position. All segments are thin.
- **night** (geocentric): planet position minus Earth position, sampled every `step` days and joined into one continuous **bold** path (the loops). Also add thin segments from the Sun (−Earth) to the planet, sampled about every 6 days.
- **sunmoon**: geocentric ecliptic longitudes of Sun and Moon. Place them on two rings with stylised radii (outer 1.0, inner 0.62); each day, draw one thin segment between them. The rings are stylised and the angles are real; the "how it works" copy must say so.

**First segment** = the birthday itself (night mode: the Sun→planet chord on the birthday) → drawn last, on top, in gold (`#c9a24b`), 2–3× line width. It's called "your line" in the UI.

**Durations:**
- `cycle` (default): one cycle from the table, starting on the birthday.
- `sinceBirth`: from birthday until today (gets denser with age). Cap the segment count, raising `step` when needed, so rendering stays under 20k segments.

**Bounds:** square, centered on the Sun (day, sunmoon) or Earth (night). Radius = max point distance × 1.05.

## 4. Look
- Background `#faf8ff` (light) / optional night theme `#14111f`
- Line colour `#4b3a78`; thin width 0.35 px @ 900 px (scale with size), alpha 0.5; bold path 0.9 px, alpha 0.9
- Themes as data (`themes.ts`): lavender (default), ink on cream, gold on night
- Print layout: drawing in the upper 75%, then name, date, place/coordinates, the sign + planet glyph and one caption line ("Venus and Earth, 8 years, from 14 June 1992")

## 5. The personal reveal (most important screen)
The drawing must feel made right now, for this one person. It must never look like a stock image loading. Sequence:

1. **Input:** first name (optional) + birthday. The button says "Draw my sky", not "Submit".
2. **Prelude (about 3 s):** the screen fades to an empty sky. Text types in: "14 June 1992. Phil, this is where Venus and Earth stood the day you were born." Two small glowing dots appear at their **real birthday positions**, with a faint orbit circle for each.
3. **Your line (about 1.5 s):** the first line is drawn slowly, in gold, between the two dots. Caption: "Your line."
4. **The drawing (about 15–20 s):** the dots start moving along their orbits, leaving lines behind. Slow at first, then faster, then slow at the end. A **date counter runs forward from their birthday** ("March 1995 … 2000 …"). It marks the moments of their life: "your 10th birthday", "today" (in since-birth mode).
5. **The ending:** the last line lands, the dots fade, and the gold line glows once. The name, date and sign are written underneath like a signature (stroke-animated text). Copy: "Drawn by Venus and Earth, for Phil."
6. **Then** the buttons appear: share video, download, make it a print. Nothing commercial shows until the drawing is done.

Rules:
- Compute everything live in the browser from the birthday. Never show a pre-made image for the sign, even though the shape family is the same.
- Gentle optional sound (one soft tone per orbit completed). Muted by default, toggle visible.
- Skip button for repeat visitors; `prefers-reduced-motion` shows steps 2 and 5 as still frames.
- The share video (MP4) records exactly this sequence, including the name, so people post their own moment.
- Name and birthday stay in the URL only if the user chooses "share link" (privacy); default URL holds the date only.

## 5b. Animation details (web)
- Canvas, devicePixelRatio aware. Draw N segments per frame, so a full drawing takes about 15–20 s (an ease-in-out speed curve looks best).
- Year counter in the UI ("Year 3 of 8"), with planet glyphs moving along their orbit (small dots).
- Respect `prefers-reduced-motion`: show the finished drawing at once.
- Buttons: replay, cycle vs since birth, theme, download preview (watermarked PNG), download video.

## 6. Pages
- `/`: scrollytelling landing. The hero draws the Venus rose live; one birthday input.
- `/draw?d=YYYY-MM-DD`: reveal + share + "make it real" (product picker with wall mock-ups). The URL holds the date so links can be shared.
- `/signs/[sign]`: 12 SEO pages (picture, planet story, day/night explanation, CTA)
- `/patterns/[planet]-earth`: planet pages (for example /patterns/venus-earth)
- `/how-it-works`: honest astronomy explanation
- `/checkout/success`, `/legal/*` (Swiss + EU: imprint, privacy, terms, withdrawal)

## 7. Server
- `POST /api/render` `{ sign?, date, mode, theme, format: 'png'|'svg'|'pdf'|'mp4', size }` → file. Watermark unless a paid order token is given.
- `POST /api/checkout` → Stripe session (product, format, options in metadata)
- `POST /api/stripe/webhook` → on paid: render the print file at 300 dpi (vector PDF where the provider accepts it), store it, email the digital download, or send the order to the POD adapter.
- `PodProvider` interface: `quote()`, `createOrder()`, `getStatus()`. One implementation (Gelato **or** Prodigi), chosen after test prints.

## 8. Social content pipeline
- `pnpm render all 2026-01-01 --format mp4 --size 1080x1920` makes 12 sign videos (9:16, about 20 s, brand end card, no audio track; music is added in the app when posting)
- `pnpm render <date> --format mp4` makes the "comment your birthday" reply video
- Later: a small queue that reads comments and renders reply videos automatically

## 9. Products (config, not hard-coded)
Digital download, unframed print, framed print and couple print. Prices live in `config/products.ts`.

## 10. Tests / acceptance
- Visual: each sign's PNG matches the look in `reference/images` (shape family, symmetry count: Jupiter 11, Saturn 28, Venus 5).
- Deterministic: same input gives a byte-identical SVG.
- Sign lookup is correct on every boundary date.
- The full animation runs at 60 fps on a mid-range phone at the 8-year Venus setting.
