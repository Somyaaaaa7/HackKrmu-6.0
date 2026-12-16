# HACK KRMU 6.0

Official website for **HACK KRMU 6.0** built with **React**, **Vite**, and **React Three Fiber**.

---

## Quick Start

```bash
# 1. Install dependencies (first time only)
npm install

# 2. Start the development server
npm start

# 3. Preview live on your phone (same Wi-Fi)
npx vite --host

# 4. Build & test production bundle locally
npm run build
npm run preview
```

---

## Where to Change Dates, Links, PDFs & Images

Everything editable is controlled from **one file**: `src/config.js` and numbered asset folders under `src/assets/` (no `public/` folder needed).

| What you want to change | File / Folder | Details |
| :--- | :--- | :--- |
| **Event Start & End Timers** | `src/config.js` | `START_DATE`, `END_DATE`, `WARNING_HOURS` |
| **Problem Statements Reveal Timer** | `src/config.js` | `PS_REVEAL_DATE` |
| **Selection Criteria Auto-Hide Date** | `src/config.js` | `SELECTION_CRITERIA_END_DATE` |
| **Registration Closing Reminder Window** | `src/config.js` | `REGISTRATION_CLOSE_DATE`, `REGISTRATION_CLOSING_DAYS` |
| **Google Form & Instagram Links** | `src/config.js` | `REGISTER_GOOGLE_FORM_URL`, `SELECT_PS_GOOGLE_FORM_URL`, `INSTAGRAM_URL` |
| **Problem Statements PDF** | `src/assets/pdfs/ps.pdf` | Replace `ps.pdf` directly (wired via `PS_PDF_URL`) |
| **Become a Sponsor Brochure PDF** | `src/assets/pdfs/brochure.pdf` | Replace `brochure.pdf` directly (wired via `SPONSOR_PDF_URL`) |
| **Selection Criteria PDF** | `src/assets/pdfs/selection-criteria.pdf` | Replace `selection-criteria.pdf` directly (wired via `SELECTION_CRITERIA_PDF_URL`) |
| **About Us Text, Stats & Photo** | `src/config.js` + `src/assets/about/1.jpg` | `ABOUT_INFO` + replace `1.jpg` |
| **Sponsor Logos & Solar Orbit** | `src/assets/sponsors/` + `src/config.js` | Drop named logos (`azure.png`, `codingninjas.png`, ...) and set `logo` in `PAID_SPONSORS` / `ORBIT_SPONSORS` |
| **Top Header Logos (Home Only)** | `src/assets/logos/` + `src/config.js` | `HackKrmuLogo.jpeg` & `krmu-banner.png` (`HERO_LOGOS`) |
| **Hackathon Themes (6 Tracks)** | `src/config.js` | `THEMES_LIST` |
| **Timeline Schedule (Day 1–3)** | `src/config.js` | `TIMELINE_DAYS` |
| **Gallery Photos & Captions** | `src/assets/gallery/` + `src/config.js` | Drop `1.jpg`, `2.jpg`... or edit `GALLERY_IMAGES` |
| **Prize Pool & Top 3 Prizes** | `src/config.js` | `PRIZE_POOL`, `PRIZES`, `TRACK_PRIZES_INFO` |
| **Team Photos & Social Links** | `src/assets/team/` + `src/config.js` | Replace `1.jpg`..`7.jpg` and edit `CONVENORS` / `CO_CONVENORS` / `TEAM` |
| **FAQs** | `src/config.js` | `FAQS_LIST` |
| **Venue Campus Photo & Maps Link** | `src/assets/venue/1.webp` + `src/config.js` | `VENUE_INFO` + replace `1.webp` |

---

## Asset Folder Structure (`src/assets/`)

All user-replaceable photos and PDFs use simple numbered filenames:

```text
src/assets/
├── pdfs/
│   ├── ps.pdf                  # Official Problem Statements PDF ("VIEW PS")
│   ├── brochure.pdf            # Sponsorship Brochure PDF ("Become a Sponsor")
│   └── selection-criteria.pdf  # Selection Criteria PDF (Themes popup)
├── about/
│   └── 1.jpg             # About Us photo
├── logos/
│   ├── HackKrmuLogo.jpeg # Top-center logo 1 (Home page only)
│   └── krmu-banner.png   # Top-center logo 2 (Home page only)
├── gallery/              # Drop 1.jpg, 2.jpg, 3.jpg ... (auto-loaded by number)
├── sponsors/             # Drop named partner logos (azure.png, codingninjas.png, ...)
├── team/
│   ├── 1.jpg             # Convenor 1 (Prof.(Dr.) Shweta Bansal)
│   ├── 2.jpg             # Convenor 2 (Dr. Amar Saraswat)
│   ├── 3.jpg             # Operations Lead (Krish Agarwal)
│   ├── 4.jpg             # Technical Lead (Somya Sharma)
│   ├── 5.jpg             # Event Lead (Anuj Narain)
│   ├── 6.jpg             # Event Lead (U. Nijaagna)
│   └── 7.jpg             # Co-Convenor (Rahul Bachhuwan)
└── venue/
    ├── 1.webp            # Final aerial K.R. Mangalam University campus photo
    └── footage/          # 60 optimized Earth Studio zoom keyframes (frame_000..frame_059.jpg)
```

---

## 1. How to Change Event Dates & Timers (`src/config.js`)

Edit `START_DATE`, `END_DATE`, `PS_REVEAL_DATE`, `SELECTION_CRITERIA_END_DATE`, and the registration closing reminder settings in `src/config.js` using IST (`+05:30`):

```js
export const START_DATE = new Date("2027-02-25T09:00:00+05:30");
export const END_DATE = new Date("2027-02-27T12:00:00+05:30");
export const PS_REVEAL_DATE = new Date("2027-02-25T11:45:00+05:30");
export const SELECTION_CRITERIA_END_DATE = new Date("2027-02-20T23:59:59+05:30");
export const REGISTRATION_CLOSE_DATE = new Date("2027-02-15T23:59:59+05:30");
export const REGISTRATION_CLOSING_DAYS = 5;
export const WARNING_HOURS = 24;
```

- **> 24h left**: Clean monochrome `DAYS : HRS : MIN : SEC` countdown.
- **<= 24h left**: Amber warning glow & badge (`LESS THAN 24 HOURS LEFT TO START`).
- **>= `END_DATE`**: Displays `Hackathon Ended — See You Next Year`.
- **`SELECTION_CRITERIA_END_DATE`**: Automatically hides the Selection Criteria notice popup & PDF button on the Themes page after this date (or sooner once `PS_REVEAL_DATE` unlocks).
- **`REGISTRATION_CLOSE_DATE` & `REGISTRATION_CLOSING_DAYS`**: Only during the final `REGISTRATION_CLOSING_DAYS` days before `REGISTRATION_CLOSE_DATE` (e.g. 10–15 Feb for a 5-day window), opens the **Registrations Closing Soon** reminder popup on the Home page right after the countdown — closing its `×` opens the Walkthrough prompt.
- **>= `PS_REVEAL_DATE`**: Hides the 6 theme rocks and reveals the centered PS Asteroid (`VIEW PS` PDF + `SELECT PS` Google Form).

---

## 2. Cross-Device Calibration & Mobile Mode

- **Phones (Portrait & Landscape)**: Opening on a portrait phone shows a lightweight top **Landscape Warning** (*"Please watch in landscape for a better experience"*) with an instant auto-start on rotation and a `"Continue anyway"` fallback.
- **Laptops, Desktops & Large Displays**: Layouts adapt dynamically by viewport width/height (split corner Walkthrough controls keeping page titles clear, viewport-fitted Sponsors solar orbit, adaptive Organising Team cards, pixel-matched 60fps/120fps Google Earth Venue zoom, and adaptive WebGL `dpr` scaling).
- Keep any new images placed in `src/assets/gallery/` or `src/assets/sponsors/` compressed under **200 KB** (`WebP`, `PNG`, or optimized `JPG`) for fast loading on mobile networks.

---

## 3. Deploying to Vercel (Exact Dev/Prod Parity)

- All media, logos, PDFs (`ps.pdf`, `brochure.pdf`, `selection-criteria.pdf`), and Earth footage frames are imported cleanly inside [src/config.js](src/config.js) / Vite globs from `src/assets/` (never via unbundled `public/` or raw `/src/...` strings), so `dist/` on Vercel matches local dev 1:1.
- [vercel.json](vercel.json) is included with SPA rewrites and immutable CDN cache headers (`max-age=31536000, immutable`) for Vite-hashed `/assets/*` bundles.
- Before pushing or deploying major asset updates, run `npm run build` followed by `npm run preview` to verify the exact production bundle locally.
