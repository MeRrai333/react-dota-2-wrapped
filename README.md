# Dota 2 Wrapped

A Spotify Wrapped-style year-in-review web app for Dota 2, powered by the public [OpenDota API](https://docs.opendota.com/). Enter any public Steam ID, OpenDota/Dotabuff profile URL, or player name to explore a 12-chapter interactive scroll story and export a 9:16 shareable recap poster.

## Features

- **Flexible Player Lookup:** Search by persona name, Steam32 ID, Steam64 ID, or OpenDota/Dotabuff profile URL, or try featured pro presets (`Dendi`, `Miracle-`, `Topson`, `Arteezy`).
- **Year-by-Year Filtering:** Switch between recent calendar years and `All Time`—including Turbo matches (`significant=0`).
- **12-Chapter Scroll Story:** Full-screen scroll-snapping slides with chapter navigation pills and keyboard controls (`ArrowUp` / `ArrowDown`, `PageUp` / `PageDown`).
- **9:16 Shareable Poster Export:** Generates a downloadable `1080×1920` PNG summary card client-side using HTML5 Canvas, complete with your signature hero render, top items, chat wheel lines, and record breakers.
- **Zero Backend & Privacy-First:** Runs entirely in the browser with dedicated `/about` and `/privacy` routes and 24-hour `localStorage` caching for static hero, item, and chat wheel metadata.

## Story Chapters

1. **Cover** — Player profile, rank badge, and selected timeframe
2. **Time in the Trenches** — Total matches and hours played
3. **The Verdict** — Win/loss record, win rate, and recent form
4. **Signature Pick** — Most played hero render and favorite lane/role
5. **Heavy Rotation** — Top 5 most played heroes
6. **Tough Breaks** — Most losses playing and hardest matchups
7. **Combat & Economy** — Total kills, KDA, GPM/XPM, and combat totals
8. **Signature Arsenal** — Top 6 most purchased non-consumable items
9. **Record Breakers** — Win/loss streaks, first bloods, triple/ultra kills, rampages, most kills, most deaths, and longest match
10. **Playstyle & Trivia** — Denies, wards/dewards, and top 3 chat wheel lines
11. **Ride or Die & Recap** — Most frequent duo partner in the selected period and year summary
12. **Shareable Poster** — 9:16 PNG preview and download

## Tech Stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite 8](https://vite.dev/)
- [Lucide React](https://lucide.dev/) icons
- [Oxlint](https://oxc.rs/) for linting
- HTML5 Canvas for 9:16 PNG poster rendering

## Getting Started

### Prerequisites

- Node.js (LTS recommended) and `npm`

### Install & Run Locally

```bash
npm install
npm run dev
```

### Available Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Type-check with `tsc -b` and build production assets to `dist/`
- `npm run preview` — Preview the production build locally (includes the `/steam-cdn` proxy)
- `npm run lint` — Run `oxlint` across the project

## Steam CDN Proxy Note

[vite.config.ts](vite.config.ts) proxies `/steam-cdn/*` to `https://cdn.cloudflare.steamstatic.com` in both `vite` dev and `vite preview` servers so hero renders and item icons can be drawn onto the export `<canvas>` without CORS tainting. If you deploy the static `dist/` build behind Nginx, Vercel, Netlify, or Cloudflare, configure an equivalent rewrite/proxy from `/steam-cdn/*` to `https://cdn.cloudflare.steamstatic.com/*` so the PNG poster export can load Steam assets cleanly.

## Project Structure

```text
src/
├── api/
│   └── opendota.ts          # OpenDota client, URL/SteamID parsing, and 24h constants cache
├── components/
│   ├── ChapterSlides.tsx    # 12 story chapter slides + footer
│   ├── InfoPages.tsx        # /about and /privacy pages
│   ├── LandingScreen.tsx    # Player search, timeframe picker, and presets
│   └── WrappedStory.tsx     # Scroll-snap container, progress bar, and navigation
├── styles/
│   ├── info-pages.css
│   ├── landing.css
│   ├── tokens.css
│   └── wrapped.css
├── types/
│   └── opendota.ts          # OpenDota API types and WrappedReport models
├── utils/
│   ├── chapters.ts          # Chapter metadata list
│   ├── posterCanvas.ts      # 1080x1920 HTML5 Canvas PNG exporter
│   └── wrappedStats.ts      # Match aggregation, streaks, records, and trivia stats
├── App.tsx                  # Client routing and state orchestration
└── main.tsx
```

## Public Match Data Requirement

Match history depends on OpenDota's public API. Players must have **Settings → Options → Social → "Expose Public Match Data"** enabled in Dota 2 for matches to appear.

## Credits & Disclaimer

- Made by [MeRrai](https://github.com/MeRrai333)
- Match and constant data provided by the [OpenDota API](https://www.opendota.com/)
- Dota 2, hero portraits, and item icons are trademarks/property of Valve Corporation. This is an unofficial fan project and is not affiliated with Valve or OpenDota.
