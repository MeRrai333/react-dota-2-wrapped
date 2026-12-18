import { ArrowLeft, Info, ShieldCheck } from 'lucide-react';
import '../styles/info-pages.css';

export type AppRoute = '/' | '/about' | '/privacy';

interface InfoPageProps {
  onNavigate: (path: AppRoute) => void;
}

function handleClientNav(
  event: React.MouseEvent<HTMLAnchorElement>,
  path: AppRoute,
  onNavigate: (path: AppRoute) => void,
) {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  event.preventDefault();
  onNavigate(path);
}

export function AboutPage({ onNavigate }: InfoPageProps) {
  return (
    <main className="info-shell">
      <article className="info-card" aria-labelledby="about-heading">
        <div className="info-topbar">
          <a
            href="/"
            className="info-back-link"
            onClick={(e) => handleClientNav(e, '/', onNavigate)}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Dota 2 Wrapped</span>
          </a>

          <span className="info-kicker">
            <Info size={13} aria-hidden="true" />
            <span>About</span>
          </span>
        </div>

        <h1 id="about-heading" className="info-title">
          About Dota 2 Wrapped
        </h1>
        <p className="info-updated">
          An interactive, Spotify Wrapped-style year-in-review for Dota 2 players.
        </p>

        <section className="info-section">
          <h2>What It Does</h2>
          <p>
            Dota 2 Wrapped turns any public Dota 2 match history into a
            chapter-by-chapter visual recap — covering playtime, win-rate
            splits, signature heroes, tough matchups, core item builds, queue
            &amp; patch trends, and a downloadable 9:16 PNG poster.
          </p>
        </section>

        <section className="info-section">
          <h2>Data Source &amp; Attribution</h2>
          <p>
            All player statistics, match totals, hero breakdowns, and item
            records are fetched live in your browser from the public{' '}
            <a
              href="https://www.opendota.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenDota API
            </a>
            . Hero portraits, full-body renders, and item icons are served from
            Steam&apos;s official CDN.
          </p>
        </section>

        <section className="info-section">
          <h2>How Stats Are Calculated</h2>
          <ul>
            <li>
              <strong>Year Filtering &amp; Turbo Mode:</strong> Queries include
              <code>significant=0</code> so Ranked, Unranked, and Turbo matches
              are all counted evenly across the selected year.
            </li>
            <li>
              <strong>Favorite Lane vs. Favorite Role:</strong> Lane stats come
              from OpenDota parsed replays. When fewer than 5 matches (or under
              10% of matches) are parsed — common for Turbo — the app falls back
              to your overall Hero Pool <strong>Favorite Role</strong> so a single
              match never skews the result.
            </li>
            <li>
              <strong>Most Bought Items &amp; Match Records:</strong>{' '}
              Paginates through your match history in the selected year (up to
              10,000 matches) to compute streaks, single-match records, play
              schedule, and top non-consumable items (filtering out items such as
              Tango, Clarities, Wards, TP Scrolls, and recipes).
            </li>
            <li>
              <strong>Playstyle &amp; Trivia:</strong> Queue split, hero
              versatility, attribute affinity, best patch, home server, and
              completion rate are derived from all-match totals and counts so
              unparsed Unranked and Turbo games are never left out.
            </li>
          </ul>
        </section>

        <section className="info-section">
          <h2>Unofficial Fan Project Disclaimer</h2>
          <p>
            Dota 2 Wrapped is an independent community project and is not
            affiliated with, sponsored by, or endorsed by Valve Corporation or
            OpenDota. Dota 2, hero artwork, item icons, and related trademarks
            are the property of Valve Corporation.
          </p>
        </section>

        <footer className="info-footer-nav">
          <span style={{ color: 'var(--text-faint)' }}>
            Dota 2 Wrapped • Made by{' '}
            <a
              href="https://github.com/MeRrai333"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--text-muted)', fontWeight: 600 }}
            >
              MeRrai
            </a>
          </span>
          <div className="info-footer-links">
            <a href="/" onClick={(e) => handleClientNav(e, '/', onNavigate)}>
              Home
            </a>
            <a
              href="/privacy"
              onClick={(e) => handleClientNav(e, '/privacy', onNavigate)}
            >
              Privacy Policy
            </a>
          </div>
        </footer>
      </article>
    </main>
  );
}

export function PrivacyPolicyPage({ onNavigate }: InfoPageProps) {
  return (
    <main className="info-shell">
      <article className="info-card" aria-labelledby="privacy-heading">
        <div className="info-topbar">
          <a
            href="/"
            className="info-back-link"
            onClick={(e) => handleClientNav(e, '/', onNavigate)}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Dota 2 Wrapped</span>
          </a>

          <span className="info-kicker">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Privacy Policy</span>
          </span>
        </div>

        <h1 id="privacy-heading" className="info-title">
          Privacy Policy
        </h1>
        <p className="info-updated">Last updated: December 18, 2026</p>

        <section className="info-section">
          <h2>1. No Personal Data Collection</h2>
          <p>
            Dota 2 Wrapped runs entirely in your web browser as a client-side
            application. We do not operate a user database, require sign-in,
            track your browsing behavior, set advertising or analytics cookies, or
            store any player IDs or search queries on our servers.
          </p>
        </section>

        <section className="info-section">
          <h2>2. Browser Local Storage</h2>
          <p>
            To keep page loads fast and avoid hitting OpenDota&apos;s public
            rate limits, the app caches static, non-personal Dota 2 game
            reference data (hero names, item metadata, and chat wheel labels) in
            your browser&apos;s <code>localStorage</code> for 24 hours. No
            personal player data is persisted to <code>localStorage</code>.
          </p>
        </section>

        <section className="info-section">
          <h2>3. Third-Party Requests</h2>
          <p>
            When you look up a Steam ID or player name, your browser sends
            requests directly to third-party services, each governed by its own
            privacy policy:
          </p>
          <ul>
            <li>
              <strong>OpenDota API</strong> (<code>api.opendota.com</code>) for
              publicly exposed match statistics and player summaries.
            </li>
            <li>
              <strong>Steam CDN</strong> (<code>steamstatic.com</code>) for
              public Steam avatars, hero renders, and item icons.
            </li>
            <li>
              <strong>Google Fonts</strong> (<code>fonts.googleapis.com</code>)
              for display and UI typography.
            </li>
          </ul>
        </section>

        <section className="info-section">
          <h2>4. Managing Your Dota 2 Match Visibility</h2>
          <p>
            Only accounts with public match history exposed to third-party
            stat sites can be viewed. If you do not want your Dota 2 matches to
            appear on OpenDota or in this app, open Dota 2 and uncheck{' '}
            <strong>
              Settings → Options → Social → &ldquo;Expose Public Match Data&rdquo;
            </strong>
            , and review your visibility options on{' '}
            <a
              href="https://www.opendota.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              opendota.com
            </a>
            .
          </p>
        </section>

        <footer className="info-footer-nav">
          <span style={{ color: 'var(--text-faint)' }}>
            Dota 2 Wrapped • Made by{' '}
            <a
              href="https://github.com/MeRrai333"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--text-muted)', fontWeight: 600 }}
            >
              MeRrai
            </a>
          </span>
          <div className="info-footer-links">
            <a href="/" onClick={(e) => handleClientNav(e, '/', onNavigate)}>
              Home
            </a>
            <a
              href="/about"
              onClick={(e) => handleClientNav(e, '/about', onNavigate)}
            >
              About
            </a>
          </div>
        </footer>
      </article>
    </main>
  );
}
