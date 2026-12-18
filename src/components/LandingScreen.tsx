import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, Search, Sparkles, X } from 'lucide-react';
import { isValidPositiveInt, parseAccountIdInput, searchPlayers } from '../api/opendota';
import { AVAILABLE_YEARS } from '../types/opendota';
import type { OpenDotaSearchResult, TimeframeOption } from '../types/opendota';
import { sanitizeHttpsUrl } from '../utils/wrappedStats';
import type { AppRoute } from './InfoPages';
import '../styles/landing.css';

interface LandingScreenProps {
  initialTimeframe: TimeframeOption;
  loading: boolean;
  error: string | null;
  onSelectPlayer: (accountId: number, timeframe: TimeframeOption) => void;
  onNavigate: (path: AppRoute) => void;
}

const FEATURED_PLAYERS = [
  { name: 'Dendi', id: 70388657, tag: 'Mid Legend' },
  { name: 'Miracle-', id: 105248644, tag: 'TI7 Winner' },
  { name: 'Topson', id: 94054712, tag: '2x TI Champ' },
  { name: 'Arteezy', id: 86745912, tag: 'Carry Icon' },
];

const TIMEFRAMES: Array<{ value: TimeframeOption; label: string }> = [
  ...AVAILABLE_YEARS.map((year) => ({ value: year, label: String(year) })),
  { value: 'all', label: 'All Time' },
];

export function LandingScreen({
  initialTimeframe,
  loading,
  error,
  onSelectPlayer,
  onNavigate,
}: LandingScreenProps) {
  const [query, setQuery] = useState('');
  const [timeframe, setTimeframe] = useState<TimeframeOption>(initialTimeframe);
  const [searchResults, setSearchResults] = useState<OpenDotaSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsedId = parseAccountIdInput(query);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (parsedId !== null || trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setSearching(true);
      setDropdownOpen(true);
      try {
        const results = await searchPlayers(trimmed, controller.signal);
        setSearchResults(results);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setSearchResults([]);
        }
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, parsedId]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError(null);

    if (parsedId !== null) {
      setDropdownOpen(false);
      onSelectPlayer(parsedId, timeframe);
      return;
    }

    if (searchResults.length > 0 && isValidPositiveInt(searchResults[0].account_id)) {
      setDropdownOpen(false);
      onSelectPlayer(searchResults[0].account_id, timeframe);
      return;
    }

    setLocalError(
      'Enter a Steam32 ID, Steam64 ID, OpenDota/Dotabuff URL, or choose a player from the search dropdown.',
    );
  }

  function handlePickResult(result: OpenDotaSearchResult) {
    if (!isValidPositiveInt(result.account_id)) return;
    setQuery(result.personaname || String(result.account_id));
    setDropdownOpen(false);
    setLocalError(null);
    onSelectPlayer(result.account_id, timeframe);
  }

  const displayError = localError || error;

  return (
    <div className="landing-shell">
      <div className="landing-mesh" aria-hidden="true" />

      <section className="landing-card" aria-labelledby="landing-heading">
        <div className="landing-kicker">
          <Sparkles size={14} aria-hidden="true" />
          <span>OpenDota Match Story</span>
        </div>

        <h1 id="landing-heading" className="landing-title">
          Your Dota 2, <span>Wrapped.</span>
        </h1>
        <p className="landing-subtitle">
          Scroll through your career highlights, signature heroes, chaotic trivia,
          and ride-or-die teammates — powered live by OpenDota.
        </p>

        <form className="search-form" onSubmit={handleSubmit}>
          <div className="input-group" ref={containerRef}>
            <label htmlFor="player-query" className="input-label">
              Player Name, Steam32 / Steam64 ID, or OpenDota / Dotabuff URL
            </label>
            <div className="input-wrap">
              <Search size={18} className="input-icon" aria-hidden="true" />
              <input
                id="player-query"
                type="text"
                className="player-input"
                placeholder="e.g. 70388657 or Dendi"
                value={query}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setQuery(nextVal);
                  setLocalError(null);
                  if (parseAccountIdInput(nextVal) !== null || nextVal.trim().length < 2) {
                    setSearchResults([]);
                    setSearching(false);
                    setDropdownOpen(false);
                  }
                }}
                onFocus={() => {
                  if (searchResults.length > 0) setDropdownOpen(true);
                }}
                autoComplete="off"
                disabled={loading}
              />
              {query && !loading && (
                <button
                  type="button"
                  className="clear-input-btn"
                  aria-label="Clear search input"
                  onClick={() => {
                    setQuery('');
                    setSearchResults([]);
                    setDropdownOpen(false);
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {dropdownOpen && parsedId === null && query.trim().length >= 2 && (
              <div className="search-dropdown" role="listbox" aria-label="Player search results">
                {searching ? (
                  <div className="search-status">Searching OpenDota players…</div>
                ) : searchResults.length === 0 ? (
                  <div className="search-status">
                    No matching players found. Try pasting a numeric Steam ID.
                  </div>
                ) : (
                  searchResults.map((result) => {
                    const avatarSrc = sanitizeHttpsUrl(result.avatarfull);
                    return (
                      <button
                        key={result.account_id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="search-option"
                        onClick={() => handlePickResult(result)}
                      >
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt=""
                            className="search-option-avatar"
                          />
                        ) : (
                          <div className="search-option-avatar" aria-hidden="true" />
                        )}
                        <span className="search-option-meta">
                          <span className="search-option-name">
                            {result.personaname || 'Anonymous Player'}
                          </span>
                          <span className="search-option-id tabular-nums">
                            ID {result.account_id}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="timeframe-row">
            <div className="timeframe-pills" role="group" aria-label="Timeframe filter">
              {TIMEFRAMES.map((item) => (
                <button
                  key={String(item.value)}
                  type="button"
                  className="timeframe-pill"
                  aria-pressed={timeframe === item.value}
                  onClick={() => setTimeframe(item.value)}
                  disabled={loading}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button type="submit" className="unwrap-btn" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spin-icon" aria-hidden="true" />
                  <span>Unwrapping…</span>
                </>
              ) : (
                <>
                  <span>Unwrap My Dota</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </div>

          {displayError && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>{displayError}</span>
            </div>
          )}
        </form>

        <div className="quick-picks">
          <span className="quick-picks-label">Quick Demo Profiles</span>
          <div className="quick-picks-grid">
            {FEATURED_PLAYERS.map((player) => (
              <button
                key={player.id}
                type="button"
                className="quick-pick-btn"
                disabled={loading}
                onClick={() => {
                  setLocalError(null);
                  onSelectPlayer(player.id, timeframe);
                }}
              >
                <span>{player.name}</span>
                <span className="quick-pick-tag">{player.tag}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <p className="landing-footnote">
          Uses public OpenDota API data. Make sure &ldquo;Expose Public Match Data&rdquo; is enabled in Dota 2 settings.
        </p>
        <p className="landing-made-by">
          Made by{' '}
          <a
            href="https://github.com/MeRrai333"
            target="_blank"
            rel="noopener noreferrer"
          >
            MeRrai
          </a>
        </p>
        <nav className="landing-footer-links" aria-label="Site information">
          <a
            href="/about"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/about');
            }}
          >
            About
          </a>
          <span aria-hidden="true">•</span>
          <a
            href="/privacy"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/privacy');
            }}
          >
            Privacy Policy
          </a>
        </nav>
      </footer>
    </div>
  );
}
