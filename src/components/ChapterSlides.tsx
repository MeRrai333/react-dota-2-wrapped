import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Award,
  Check,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Package,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  TrendingDown,
  Trophy,
  Users,
} from 'lucide-react';
import type { MatchRecordHighlight, WrappedReport } from '../types/opendota';
import type { AppRoute } from './InfoPages';
import {
  copyPosterImage,
  downloadPosterPng,
  renderWrappedPoster,
} from '../utils/posterCanvas';
import {
  buildShareText,
  formatCompact,
  formatDurationLong,
  formatDurationMMSS,
  formatShortDate,
} from '../utils/wrappedStats';

interface ChapterSlidesProps {
  report: WrappedReport;
  activeChapterId: string;
  onJumpToChapter: (chapterId: string) => void;
  onResetPlayer: () => void;
  onNavigate: (path: AppRoute) => void;
}

function SafeImage({
  src,
  fallbackSrc,
  alt,
  className,
}: {
  src: string | null | undefined;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
}) {
  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  const activeSrc = !failedPrimary ? src : !failedFallback ? fallbackSrc : null;

  if (!activeSrc) {
    return <div className={className} aria-hidden="true" />;
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => {
        if (!failedPrimary) setFailedPrimary(true);
        else setFailedFallback(true);
      }}
    />
  );
}

function RecordMatchCard({
  label,
  headlineValue,
  accentColor,
  record,
}: {
  label: string;
  headlineValue: string;
  accentColor: string;
  record: MatchRecordHighlight | null;
}) {
  return (
    <div className="glass-panel record-card">
      <div>
        <span className="stat-label">{label}</span>
        {record ? (
          <>
            <span className="stat-value tabular-nums" style={{ color: accentColor }}>
              {headlineValue}
            </span>
            <div className="record-hero-row" style={{ marginTop: '0.65rem' }}>
              <SafeImage
                src={record.heroImgUrl}
                alt={record.heroName}
                className="record-thumb"
              />
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                  {record.heroName}
                </strong>
                <span className="stat-sub tabular-nums" style={{ marginTop: 2, fontSize: '0.8rem' }}>
                  {record.kills}/{record.deaths}/{record.assists} • {formatDurationLong(record.durationSec)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="stat-sub">No match record found in this timeframe.</p>
        )}
      </div>

      {record && (
        <div className="record-meta-row">
          <span
            className={`record-result-pill ${record.isWin ? 'form-pill-win' : 'form-pill-loss'}`}
          >
            {record.isWin ? 'WIN' : 'LOSS'}
          </span>
          <span>{formatShortDate(record.startTime)}</span>
          {Number.isSafeInteger(record.matchId) && record.matchId > 0 && (
            <a
              href={`https://www.opendota.com/matches/${record.matchId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="record-link"
            >
              <span>Match</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function ChapterSlides({
  report,
  activeChapterId,
  onJumpToChapter,
  onResetPlayer,
  onNavigate,
}: ChapterSlidesProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [imgActionError, setImgActionError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const maxTopHeroGames = Math.max(1, report.topHeroes[0]?.games ?? 1);
  const maxTopItemGames = Math.max(1, report.topItems[0]?.games ?? 1);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (canvas && active) {
      void renderWrappedPoster(canvas, report);
    }
    return () => {
      active = false;
    };
  }, [report]);

  async function handleCopySummary() {
    const text = buildShareText(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2200);
    } catch {
      setCopiedText(false);
    }
  }

  async function handleDownloadPoster() {
    if (!canvasRef.current) return;
    setImgActionError(null);
    try {
      await downloadPosterPng(canvasRef.current, report);
    } catch (err) {
      setImgActionError(
        err instanceof Error ? err.message : 'Could not download poster.',
      );
    }
  }

  async function handleCopyPoster() {
    if (!canvasRef.current) return;
    setImgActionError(null);
    try {
      const ok = await copyPosterImage(canvasRef.current);
      if (!ok) {
        setImgActionError(
          'Clipboard image copy is not supported in this browser. Use Download PNG instead.',
        );
        return;
      }
      setCopiedImg(true);
      window.setTimeout(() => setCopiedImg(false), 2200);
    } catch {
      setImgActionError(
        'Could not copy image to clipboard. Try Download PNG instead.',
      );
    }
  }

  return (
    <>
      {/* 01 — Cover */}
      <section
        id="chapter-cover"
        data-active={activeChapterId === 'chapter-cover' ? 'true' : 'false'}
        className="story-slide slide-theme-cover anim-rise"
        aria-labelledby="heading-chapter-cover"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Chapter 01 • {report.timeframeLabel}</span>
          </div>

          <div className="cover-hero">
            <SafeImage
              src={report.player.avatarUrl}
              alt={`${report.player.displayName} avatar`}
              className="cover-avatar"
            />
            <div>
              <h1
                id="heading-chapter-cover"
                tabIndex={-1}
                className="slide-heading"
              >
                {report.player.displayName}
              </h1>
              {report.player.proName && (
                <p className="slide-lead" style={{ marginTop: '0.35rem' }}>
                  Also known in pubs as <strong>{report.player.personaName}</strong>
                </p>
              )}
              <div className="cover-badges">
                <span className="badge-chip">
                  <Trophy size={15} aria-hidden="true" />
                  {report.player.rankLabel}
                </span>
                <span className="badge-chip tabular-nums">
                  {report.overview.totalGames.toLocaleString('en-US')} Matches
                </span>
                <span className="badge-chip">{report.archetype.title}</span>
              </div>
            </div>
          </div>

          <p className="slide-lead">
            Every rampage, every sneaky ward, every 60-minute base race — distilled
            straight from your public OpenDota match history.
          </p>

          <button
            type="button"
            className="scroll-cue-btn"
            onClick={() => onJumpToChapter('chapter-time')}
          >
            <span>Scroll to Unwrap</span>
            <ArrowDown size={17} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 02 — Time in the Trenches */}
      <section
        id="chapter-time"
        data-active={activeChapterId === 'chapter-time' ? 'true' : 'false'}
        className="story-slide slide-theme-time anim-rise"
        aria-labelledby="heading-chapter-time"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Clock size={14} aria-hidden="true" />
            <span>Chapter 02 • Time in the Trenches ({report.timeframeLabel})</span>
          </div>

          <h2 id="heading-chapter-time" tabIndex={-1} className="slide-heading">
            You logged
          </h2>

          <div className="giant-stat tabular-nums">
            {report.overview.totalHours.toLocaleString('en-US')} hrs
          </div>

          <p className="slide-lead">{report.overview.funTimeComparison}</p>

          <div className="stat-grid-3">
            <div className="glass-panel">
              <span className="stat-label">Total Matches</span>
              <span className="stat-value tabular-nums">
                {report.overview.totalGames.toLocaleString('en-US')}
              </span>
              <span className="stat-sub">Publicly tracked games</span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Full Days Played</span>
              <span className="stat-value tabular-nums">
                {report.overview.totalDays.toLocaleString('en-US')}d
              </span>
              <span className="stat-sub">Non-stop Ancient defense</span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Avg Match Length</span>
              <span className="stat-value tabular-nums">
                {formatDurationMMSS(report.overview.avgDurationSec)}
              </span>
              <span className="stat-sub">Minutes per match</span>
            </div>
          </div>
        </div>
      </section>

      {/* 03 — The Verdict */}
      <section
        id="chapter-verdict"
        data-active={activeChapterId === 'chapter-verdict' ? 'true' : 'false'}
        className="story-slide slide-theme-verdict anim-zoom"
        aria-labelledby="heading-chapter-verdict"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Award size={14} aria-hidden="true" />
            <span>Chapter 03 • The Verdict</span>
          </div>

          <h2 id="heading-chapter-verdict" tabIndex={-1} className="slide-heading">
            {report.overview.winrate >= 52
              ? 'Built for the W.'
              : report.overview.winrate >= 49
                ? 'Trench warfare, balanced.'
                : 'Character-building arc.'}
          </h2>

          <div className="giant-stat tabular-nums" style={{ color: 'var(--radiant-teal)' }}>
            {report.overview.winrate.toFixed(1)}% WR
          </div>

          <div className="stat-grid-2">
            <div className="glass-panel">
              <span className="stat-label">Overall Record</span>
              <span className="stat-value tabular-nums">
                {report.overview.wins.toLocaleString('en-US')}W –{' '}
                {report.overview.losses.toLocaleString('en-US')}L
              </span>
              <span className="stat-sub">
                Net {report.overview.wins - report.overview.losses >= 0 ? '+' : ''}
                {(report.overview.wins - report.overview.losses).toLocaleString('en-US')} games
              </span>
            </div>

            <div className="glass-panel split-bar-wrap">
              <div className="faction-row">
                <div className="faction-header">
                  <span>Radiant ({report.factionSplit.radiantGames.toLocaleString('en-US')})</span>
                  <span className="tabular-nums">
                    {report.factionSplit.radiantWinrate.toFixed(1)}% WR
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-bar-radiant"
                    style={{ width: `${Math.min(100, report.factionSplit.radiantWinrate)}%` }}
                  />
                </div>
              </div>

              <div className="faction-row">
                <div className="faction-header">
                  <span>Dire ({report.factionSplit.direGames.toLocaleString('en-US')})</span>
                  <span className="tabular-nums">
                    {report.factionSplit.direWinrate.toFixed(1)}% WR
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-bar-dire"
                    style={{ width: `${Math.min(100, report.factionSplit.direWinrate)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {report.recentForm.length > 0 && (
            <div className="glass-panel">
              <span className="stat-label">
                Latest {report.recentForm.length} Matches Form ({report.timeframeLabel})
              </span>
              <div className="recent-form-row">
                {report.recentForm.map((m) => (
                  <span
                    key={m.matchId}
                    className={`form-pill ${m.isWin ? 'form-pill-win' : 'form-pill-loss'}`}
                    title={`${m.heroName}: ${m.kills}/${m.deaths}/${m.assists}`}
                  >
                    {m.isWin ? 'W' : 'L'}
                  </span>
                ))}
              </div>
              {report.bestRecentMatch && (
                <span className="stat-sub">
                  Hottest recent game: <strong>{report.bestRecentMatch.heroName}</strong> with{' '}
                  <span className="tabular-nums">
                    {report.bestRecentMatch.kills}/{report.bestRecentMatch.deaths}/
                    {report.bestRecentMatch.assists}
                  </span>{' '}
                  ({report.bestRecentMatch.gpm} GPM)
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 04 — Signature Pick, Favorite Lane & Kryptonite */}
      <section
        id="chapter-signature"
        data-active={activeChapterId === 'chapter-signature' ? 'true' : 'false'}
        className="story-slide slide-theme-signature anim-zoom"
        aria-labelledby="heading-chapter-signature"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Flame size={14} aria-hidden="true" />
            <span>Chapter 04 • Signature Pick</span>
          </div>

          <h2 id="heading-chapter-signature" tabIndex={-1} className="slide-heading">
            {report.signatureHero
              ? `Your comfort pick was ${report.signatureHero.name}.`
              : 'Hero mastery in progress.'}
          </h2>

          <div className="signature-layout">
            {report.signatureHero ? (
              <div className="hero-spotlight-card">
                <SafeImage
                  key={report.signatureHero.heroId}
                  src={report.signatureHero.fullBodyUrl}
                  fallbackSrc={report.signatureHero.imgUrl}
                  alt={`${report.signatureHero.name} full body render`}
                  className="hero-fullbody-img"
                />
                <div className="hero-spotlight-scrim" aria-hidden="true" />
                <div className="hero-spotlight-body">
                  <span className="stat-label" style={{ color: 'var(--aegis-gold)' }}>
                    #1 Most Played Hero • {report.timeframeLabel}
                  </span>
                  <div className="stat-value" style={{ fontSize: '2rem' }}>
                    {report.signatureHero.name}
                  </div>
                  <p className="stat-sub" style={{ fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                    <span className="tabular-nums">
                      {report.signatureHero.games.toLocaleString('en-US')}
                    </span>{' '}
                    matches •{' '}
                    <span className="tabular-nums">
                      {report.signatureHero.winrate.toFixed(1)}%
                    </span>{' '}
                    winrate ({report.signatureHero.win.toLocaleString('en-US')} wins)
                  </p>
                </div>
              </div>
            ) : (
              <div className="glass-panel">
                <span className="stat-label">No hero breakdown</span>
                <p className="stat-sub">OpenDota did not return hero stats for this window.</p>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="glass-panel">
                <span className="stat-label" style={{ color: 'var(--radiant-teal)' }}>
                  <Compass size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} aria-hidden="true" />
                  {report.preferredLane ? 'Favorite Lane' : 'Favorite Role'}
                </span>
                {report.preferredLane ? (
                  <>
                    <div className="stat-value" style={{ fontSize: '1.55rem' }}>
                      {report.preferredLane.label}
                    </div>
                    <span className="stat-sub tabular-nums">
                      {report.preferredLane.sharePct.toFixed(0)}% of {report.parsedLaneGames.toLocaleString('en-US')} parsed matches •{' '}
                      {report.preferredLane.winrate.toFixed(1)}% WR (Pos 1/5 = Safe, Pos 3/4 = Offlane)
                    </span>
                    {report.laneBreakdown.length > 1 && (
                      <div className="lane-mini-list">
                        {report.laneBreakdown.map((lane) => (
                          <div key={lane.label} className="lane-mini-row">
                            <div className="lane-mini-header">
                              <span>{lane.label}</span>
                              <span className="tabular-nums">
                                {lane.sharePct.toFixed(0)}% ({lane.winrate.toFixed(0)}% WR)
                              </span>
                            </div>
                            <div className="lane-mini-track">
                              <div
                                className="lane-mini-bar"
                                style={{ width: `${Math.max(6, lane.sharePct)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : report.roleBreakdown.length > 0 ? (
                  <>
                    <div className="stat-value" style={{ fontSize: '1.55rem' }}>
                      {report.roleBreakdown[0].role}
                    </div>
                    <span className="stat-sub tabular-nums">
                      In {report.roleBreakdown[0].sharePct.toFixed(0)}% of matches •{' '}
                      {report.roleBreakdown[0].winrate.toFixed(1)}% WR
                    </span>
                    <div className="lane-mini-list">
                      {report.roleBreakdown.map((entry) => (
                        <div key={entry.role} className="lane-mini-row">
                          <div className="lane-mini-header">
                            <span>{entry.role}</span>
                            <span className="tabular-nums">
                              {entry.sharePct.toFixed(0)}% ({entry.winrate.toFixed(0)}% WR)
                            </span>
                          </div>
                          <div className="lane-mini-track">
                            <div
                              className="lane-mini-bar"
                              style={{ width: `${Math.max(6, entry.sharePct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="stat-sub">Not enough lane or hero role data for this timeframe.</p>
                )}
              </div>

              <div className="glass-panel">
                <span className="stat-label" style={{ color: 'var(--electric-coral)' }}>
                  <Skull size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} aria-hidden="true" />
                  Kryptonite Matchup
                </span>
                {report.nemesisHero ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <SafeImage
                        src={report.nemesisHero.imgUrl}
                        alt={report.nemesisHero.name}
                        className="roster-thumb"
                      />
                      <div>
                        <strong style={{ fontSize: '1.2rem' }}>{report.nemesisHero.name}</strong>
                        <span className="stat-sub">
                          <span className="tabular-nums">
                            {report.nemesisHero.winrate.toFixed(1)}%
                          </span>{' '}
                          winrate against ({report.nemesisHero.againstGames} games)
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="stat-sub">Not enough matches against a single hero to crown a nemesis.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 05 — Top 5 Roster */}
      <section
        id="chapter-roster"
        data-active={activeChapterId === 'chapter-roster' ? 'true' : 'false'}
        className="story-slide slide-theme-roster anim-slide-x"
        aria-labelledby="heading-chapter-roster"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Shield size={14} aria-hidden="true" />
            <span>Chapter 05 • Heavy Rotation</span>
          </div>

          <h2 id="heading-chapter-roster" tabIndex={-1} className="slide-heading">
            Your Top 5 Heroes
          </h2>

          <div className="roster-list">
            {report.topHeroes.map((hero, index) => (
              <div key={hero.heroId} className="roster-item">
                <span className="roster-rank tabular-nums">0{index + 1}</span>
                <SafeImage src={hero.imgUrl} alt={hero.name} className="roster-thumb" />
                <div className="roster-meta">
                  <span className="roster-name">{hero.name}</span>
                  <div className="roster-bar-track">
                    <div
                      className="roster-bar-fill"
                      style={{ width: `${Math.max(8, (hero.games / maxTopHeroGames) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="roster-stats tabular-nums">
                  <strong>{hero.games.toLocaleString('en-US')}</strong> games
                  <div className="stat-sub" style={{ marginTop: 2 }}>
                    {hero.winrate.toFixed(1)}% WR
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 06 — Tough Breaks: Lowest Win Rate Playing & Against */}
      <section
        id="chapter-losses"
        data-active={activeChapterId === 'chapter-losses' ? 'true' : 'false'}
        className="story-slide slide-theme-losses anim-slide-x"
        aria-labelledby="heading-chapter-losses"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow" style={{ color: 'var(--electric-coral)' }}>
            <TrendingDown size={14} aria-hidden="true" />
            <span>Chapter 06 • Tough Breaks</span>
          </div>

          <h2 id="heading-chapter-losses" tabIndex={-1} className="slide-heading">
            Where the MMR hurt most
          </h2>

          <div className="losses-grid">
            <div className="glass-panel">
              <h3 className="loss-panel-title">
                <TrendingDown size={18} style={{ color: 'var(--electric-coral)' }} aria-hidden="true" />
                <span>Lowest Win Rate Playing</span>
              </h3>
              {report.mostLostHeroes.length > 0 ? (
                <div className="loss-list">
                  {report.mostLostHeroes.map((hero, idx) => (
                    <div key={hero.heroId} className="loss-item">
                      <span className="roster-rank tabular-nums" style={{ fontSize: '0.95rem', color: 'var(--electric-coral)' }}>
                        {idx + 1}
                      </span>
                      <SafeImage src={hero.imgUrl} alt={hero.name} className="loss-thumb" />
                      <div className="roster-meta">
                        <span className="roster-name" style={{ fontSize: '0.92rem' }}>
                          {hero.name}
                        </span>
                        <div className="roster-bar-track">
                          <div
                            className="loss-bar-fill"
                            style={{ width: `${Math.max(10, 100 - hero.winrate)}%` }}
                          />
                        </div>
                      </div>
                      <div className="roster-stats tabular-nums" style={{ fontSize: '0.8rem' }}>
                        <strong>{hero.winrate.toFixed(1)}% WR</strong>
                        <div className="stat-sub" style={{ fontSize: '0.72rem', marginTop: 1 }}>
                          {hero.win}W – {hero.losses}L ({hero.games}g)
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="stat-sub">No hero losses recorded in this timeframe.</p>
              )}
            </div>

            <div className="glass-panel">
              <h3 className="loss-panel-title">
                <Skull size={18} style={{ color: 'var(--electric-coral)' }} aria-hidden="true" />
                <span>Kryptonite • Lowest Win Rate Against</span>
              </h3>
              {report.topNemesisHeroes.length > 0 ? (
                <div className="loss-list">
                  {report.topNemesisHeroes.map((enemy, idx) => (
                    <div key={enemy.heroId} className="loss-item">
                      <span className="roster-rank tabular-nums" style={{ fontSize: '0.95rem', color: 'var(--electric-coral)' }}>
                        {idx + 1}
                      </span>
                      <SafeImage src={enemy.imgUrl} alt={enemy.name} className="loss-thumb" />
                      <div className="roster-meta">
                        <span className="roster-name" style={{ fontSize: '0.92rem' }}>
                          {enemy.name}
                        </span>
                        <div className="roster-bar-track">
                          <div
                            className="loss-bar-fill"
                            style={{ width: `${Math.max(10, 100 - enemy.winrate)}%` }}
                          />
                        </div>
                      </div>
                      <div className="roster-stats tabular-nums" style={{ fontSize: '0.8rem' }}>
                        <strong>{enemy.winrate.toFixed(1)}% WR</strong>
                        <div className="stat-sub" style={{ fontSize: '0.72rem', marginTop: 1 }}>
                          {enemy.againstWin}W – {enemy.againstLosses}L ({enemy.againstGames}g)
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="stat-sub">No matchup loss data available for this timeframe.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 07 — Combat & Economy */}
      <section
        id="chapter-combat"
        data-active={activeChapterId === 'chapter-combat' ? 'true' : 'false'}
        className="story-slide slide-theme-combat anim-tilt"
        aria-labelledby="heading-chapter-combat"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Swords size={14} aria-hidden="true" />
            <span>Chapter 07 • Combat &amp; Economy</span>
          </div>

          <h2 id="heading-chapter-combat" tabIndex={-1} className="slide-heading">
            {formatCompact(report.combat.totalKills)} kills &amp;{' '}
            {formatCompact(report.combat.totalHeroDamage)} damage.
          </h2>

          <div className="stat-grid-3">
            <div className="glass-panel">
              <span className="stat-label">Total Kills</span>
              <span className="stat-value tabular-nums" style={{ color: 'var(--electric-coral)' }}>
                {formatCompact(report.combat.totalKills)}
              </span>
              <span className="stat-sub tabular-nums">
                {report.combat.avgKills.toFixed(1)} avg kills / match
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Total Deaths</span>
              <span className="stat-value tabular-nums">
                {formatCompact(report.combat.totalDeaths)}
              </span>
              <span className="stat-sub tabular-nums">
                {report.combat.avgDeaths.toFixed(1)} avg deaths / match
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Total Assists</span>
              <span className="stat-value tabular-nums">
                {formatCompact(report.combat.totalAssists)}
              </span>
              <span className="stat-sub tabular-nums">
                {report.combat.avgAssists.toFixed(1)} avg assists / match
              </span>
            </div>
          </div>

          <div className="stat-grid-3">
            <div className="glass-panel">
              <span className="stat-label">Average K / D / A</span>
              <span className="stat-value tabular-nums">
                {report.combat.avgKills.toFixed(1)} / {report.combat.avgDeaths.toFixed(1)} /{' '}
                {report.combat.avgAssists.toFixed(1)}
              </span>
              <span className="stat-sub tabular-nums">
                {report.combat.avgKda.toFixed(2)} avg KDA ratio
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Farm Pace</span>
              <span className="stat-value tabular-nums">
                {Math.round(report.combat.avgGpm)} GPM
              </span>
              <span className="stat-sub tabular-nums">
                {Math.round(report.combat.avgXpm)} XPM •{' '}
                {formatCompact(report.combat.totalLastHits)} LH
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Tower Damage</span>
              <span className="stat-value tabular-nums">
                {formatCompact(report.combat.totalTowerDamage)}
              </span>
              <span className="stat-sub tabular-nums">
                {formatCompact(report.combat.totalHeroDamage)} hero dmg
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 08 — Most Bought Items (Non-Consumable) */}
      <section
        id="chapter-items"
        data-active={activeChapterId === 'chapter-items' ? 'true' : 'false'}
        className="story-slide slide-theme-items anim-zoom"
        aria-labelledby="heading-chapter-items"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow" style={{ color: 'var(--aegis-gold)' }}>
            <Package size={14} aria-hidden="true" />
            <span>Chapter 08 • Signature Arsenal</span>
          </div>

          <h2 id="heading-chapter-items" tabIndex={-1} className="slide-heading">
            {report.topItems[0]
              ? `You trusted ${report.topItems[0].name} most.`
              : 'Your Most Bought Items'}
          </h2>

          {report.topItems.length > 0 ? (
            <>
              <p className="slide-lead">
                Top finished &amp; core items across{' '}
                <span className="tabular-nums">
                  {report.itemsSampledMatches.toLocaleString('en-US')}
                </span>{' '}
                matches (consumables like Tango, Clarities, and Wards excluded).
              </p>
              <div className="items-grid">
                {report.topItems.map((item, idx) => (
                  <div key={item.itemId} className="item-card">
                    <span className="roster-rank tabular-nums" style={{ fontSize: '1rem', color: 'var(--aegis-gold)' }}>
                      0{idx + 1}
                    </span>
                    <SafeImage
                      src={item.imgUrl}
                      alt={item.name}
                      className="item-icon"
                    />
                    <div className="roster-meta">
                      <span className="roster-name" style={{ fontSize: '0.96rem' }}>
                        {item.name}
                      </span>
                      <div className="roster-bar-track">
                        <div
                          className="item-bar-fill"
                          style={{ width: `${Math.max(10, (item.games / maxTopItemGames) * 100)}%` }}
                        />
                      </div>
                      {item.cost > 0 && (
                        <span className="stat-sub tabular-nums" style={{ fontSize: '0.74rem', marginTop: 3 }}>
                          {item.cost.toLocaleString('en-US')}g
                        </span>
                      )}
                    </div>
                    <div className="roster-stats tabular-nums" style={{ fontSize: '0.84rem' }}>
                      <strong>{item.games.toLocaleString('en-US')}</strong> games
                      <div className="stat-sub" style={{ fontSize: '0.74rem', marginTop: 2 }}>
                        {item.winrate.toFixed(1)}% WR
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="glass-panel">
              <span className="stat-label">No item build data</span>
              <p className="stat-sub">
                OpenDota did not return end-game item slots for this timeframe.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 09 — Record Breakers: Streaks, Most Kills, Most Deaths & Longest Match */}
      <section
        id="chapter-records"
        data-active={activeChapterId === 'chapter-records' ? 'true' : 'false'}
        className="story-slide slide-theme-records anim-rise"
        aria-labelledby="heading-chapter-records"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow" style={{ color: 'var(--aegis-gold)' }}>
            <Trophy size={14} aria-hidden="true" />
            <span>Chapter 09 • Record Breakers</span>
          </div>

          <h2 id="heading-chapter-records" tabIndex={-1} className="slide-heading">
            Peaks, streaks &amp; marathons
          </h2>

          <div className="stat-grid-2">
            <div className="glass-panel">
              <span className="stat-label" style={{ color: 'var(--radiant-teal)' }}>
                Longest Win Streak
              </span>
              <span className="stat-value tabular-nums" style={{ color: 'var(--radiant-teal)' }}>
                {report.records.maxWinStreak.toLocaleString('en-US')}{' '}
                {report.records.maxWinStreak === 1 ? 'win' : 'wins'}
              </span>
              <span className="stat-sub">Unstoppable momentum</span>
            </div>

            <div className="glass-panel">
              <span className="stat-label" style={{ color: 'var(--electric-coral)' }}>
                Longest Lose Streak
              </span>
              <span className="stat-value tabular-nums" style={{ color: 'var(--electric-coral)' }}>
                {report.records.maxLoseStreak.toLocaleString('en-US')}{' '}
                {report.records.maxLoseStreak === 1 ? 'loss' : 'losses'}
              </span>
              <span className="stat-sub">Queueing into the pain</span>
            </div>
          </div>

          <div className="stat-grid-3">
            <RecordMatchCard
              label="Most Kills Match"
              headlineValue={
                report.records.mostKillsMatch
                  ? `${report.records.mostKillsMatch.kills} kills`
                  : 'N/A'
              }
              accentColor="var(--acid-lime)"
              record={report.records.mostKillsMatch}
            />
            <RecordMatchCard
              label="Most Deaths Match"
              headlineValue={
                report.records.mostDeathsMatch
                  ? `${report.records.mostDeathsMatch.deaths} deaths`
                  : 'N/A'
              }
              accentColor="var(--electric-coral)"
              record={report.records.mostDeathsMatch}
            />
            <RecordMatchCard
              label="Longest Match"
              headlineValue={
                report.records.longestMatch
                  ? formatDurationLong(report.records.longestMatch.durationSec)
                  : 'N/A'
              }
              accentColor="var(--aegis-gold)"
              record={report.records.longestMatch}
            />
          </div>

          <div className="stat-grid-3">
            <RecordMatchCard
              label="Fastest Win"
              headlineValue={
                report.records.fastestWinMatch
                  ? formatDurationLong(report.records.fastestWinMatch.durationSec)
                  : 'N/A'
              }
              accentColor="var(--radiant-teal)"
              record={report.records.fastestWinMatch}
            />
            <RecordMatchCard
              label="Best KDA Match"
              headlineValue={
                report.records.bestKdaMatch
                  ? `${report.records.bestKdaMatch.kdaRatio.toFixed(1)} KDA`
                  : 'N/A'
              }
              accentColor="var(--acid-lime)"
              record={report.records.bestKdaMatch}
            />
            <RecordMatchCard
              label="Most Assists Match"
              headlineValue={
                report.records.mostAssistsMatch
                  ? `${report.records.mostAssistsMatch.assists} assists`
                  : 'N/A'
              }
              accentColor="var(--aegis-gold)"
              record={report.records.mostAssistsMatch}
            />
          </div>
        </div>
      </section>

      {/* 10 — Playstyle & Trivia */}
      <section
        id="chapter-trivia"
        data-active={activeChapterId === 'chapter-trivia' ? 'true' : 'false'}
        className="story-slide slide-theme-trivia anim-tilt"
        aria-labelledby="heading-chapter-trivia"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Chapter 10 • Playstyle &amp; Trivia</span>
          </div>

          <div className="archetype-banner">
            <span className="stat-label" style={{ color: 'var(--acid-lime)' }}>
              Dota Persona • {report.archetype.badge}
            </span>
            <h2
              id="heading-chapter-trivia"
              tabIndex={-1}
              className="slide-heading"
              style={{ fontSize: 'clamp(1.75rem, 4vw, 2.9rem)' }}
            >
              {report.archetype.title}
            </h2>
            <p className="slide-lead" style={{ marginTop: '0.5rem' }}>
              {report.archetype.tagline}
            </p>
          </div>

          <div className="stat-grid-3">
            <div className="glass-panel">
              <span className="stat-label">Queue Split</span>
              <span className="stat-value" style={{ fontSize: '1.55rem' }}>
                {report.trivia.queuePrimary
                  ? `${report.trivia.queuePrimary.label} (${report.trivia.queuePrimary.sharePct.toFixed(0)}%)`
                  : 'N/A'}
              </span>
              <span className="stat-sub tabular-nums">
                {report.trivia.queueBreakdown.length > 0
                  ? report.trivia.queueBreakdown
                      .slice(0, 3)
                      .map((q) => `${q.label} ${q.winrate.toFixed(0)}% WR`)
                      .join(' • ')
                  : 'No mode breakdown'}
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Hero Versatility</span>
              <span className="stat-value tabular-nums">
                {report.trivia.uniqueHeroes.toLocaleString('en-US')}{' '}
                {report.trivia.uniqueHeroes === 1 ? 'Hero' : 'Heroes'}
              </span>
              <span className="stat-sub tabular-nums">
                {report.trivia.totalHeroRoster > 0
                  ? `${report.trivia.uniqueHeroes}/${report.trivia.totalHeroRoster} roster • Top 3 = ${report.trivia.top3HeroSharePct.toFixed(0)}%`
                  : `Top 3 = ${report.trivia.top3HeroSharePct.toFixed(0)}% of matches`}
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Attribute Affinity</span>
              <span className="stat-value" style={{ fontSize: '1.55rem' }}>
                {report.trivia.topAttribute
                  ? report.trivia.topAttribute.label
                  : 'N/A'}
              </span>
              <span className="stat-sub tabular-nums">
                {report.trivia.topAttribute
                  ? `${report.trivia.topAttribute.sharePct.toFixed(0)}% of games • ${report.trivia.topAttribute.winrate.toFixed(1)}% WR`
                  : 'No attribute data'}
              </span>
            </div>
          </div>

          <div className="stat-grid-3">
            <div className="glass-panel">
              <span className="stat-label">Best Patch</span>
              <span className="stat-value tabular-nums" style={{ fontSize: '1.55rem' }}>
                {report.trivia.bestPatch ? report.trivia.bestPatch.name : 'N/A'}
              </span>
              <span className="stat-sub tabular-nums">
                {report.trivia.bestPatch
                  ? `${report.trivia.bestPatch.winrate.toFixed(1)}% WR across ${report.trivia.bestPatch.games.toLocaleString('en-US')} games`
                  : 'No patch data'}
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Home Server</span>
              <span className="stat-value" style={{ fontSize: '1.55rem' }}>
                {report.trivia.homeRegion ? report.trivia.homeRegion.name : 'N/A'}
              </span>
              <span className="stat-sub tabular-nums">
                {report.trivia.homeRegion
                  ? `${report.trivia.homeRegion.sharePct.toFixed(0)}% of games • ${report.trivia.homeRegion.winrate.toFixed(1)}% WR`
                  : 'No region data'}
              </span>
            </div>
            <div className="glass-panel">
              <span className="stat-label">Creep Denies</span>
              <span className="stat-value tabular-nums">
                {formatCompact(report.trivia.denies)}
              </span>
              <span className="stat-sub">Gold &amp; XP stolen in lane</span>
            </div>
          </div>

          <div className="glass-panel">
            <span className="stat-label">Play Schedule &amp; Discipline</span>
            <div className="schedule-list">
              <div className="schedule-item">
                <span className="schedule-tag">Peak Hours</span>
                <span className="schedule-value">
                  {report.trivia.schedule.personaLabel}
                </span>
                <span className="schedule-sub tabular-nums">
                  {report.trivia.schedule.peakWindowLabel} ({report.trivia.schedule.peakWindowPct.toFixed(0)}% of games)
                </span>
              </div>
              <div className="schedule-item">
                <span className="schedule-tag">Best Day</span>
                <span className="schedule-value">
                  {report.trivia.schedule.bestDayLabel ?? 'N/A'}
                </span>
                <span className="schedule-sub tabular-nums">
                  {report.trivia.schedule.bestDayLabel
                    ? `${report.trivia.schedule.bestDayWinrate.toFixed(1)}% WR across ${report.trivia.schedule.bestDayGames.toLocaleString('en-US')} games`
                    : 'Not enough match timestamps'}
                </span>
              </div>
              <div className="schedule-item">
                <span className="schedule-tag">Completion &amp; Peak Month</span>
                <span className="schedule-value tabular-nums">
                  {report.trivia.schedule.completionPct.toFixed(1)}% Clean
                </span>
                <span className="schedule-sub tabular-nums">
                  {report.trivia.schedule.abandonCount} {report.trivia.schedule.abandonCount === 1 ? 'abandon' : 'abandons'}
                  {report.trivia.schedule.busiestMonthLabel
                    ? ` • Busiest: ${report.trivia.schedule.busiestMonthLabel} (${report.trivia.schedule.busiestMonthGames}g)`
                    : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 09 — Ride or Die & Wrapped Receipt */}
      <section
        id="chapter-receipt"
        data-active={activeChapterId === 'chapter-receipt' ? 'true' : 'false'}
        className="story-slide slide-theme-receipt anim-rise"
        aria-labelledby="heading-chapter-receipt"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <Users size={14} aria-hidden="true" />
            <span>Chapter 11 • Ride or Die &amp; Recap</span>
          </div>

          <h2 id="heading-chapter-receipt" tabIndex={-1} className="slide-heading">
            Your Dota Receipt
          </h2>

          {report.topPeer ? (
            <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <SafeImage
                src={report.topPeer.avatarUrl}
                alt={`${report.topPeer.name} avatar`}
                className="search-option-avatar"
              />
              <div style={{ flex: 1, minWidth: 180 }}>
                <span className="stat-label">
                  Most Frequent Duo • {report.timeframeLabel}
                </span>
                <strong style={{ fontSize: '1.2rem' }}>{report.topPeer.name}</strong>
                <span className="stat-sub tabular-nums">
                  {report.topPeer.withGames.toLocaleString('en-US')} games together •{' '}
                  {report.topPeer.withWinrate.toFixed(1)}% winrate
                </span>
              </div>
            </div>
          ) : (
            <div className="glass-panel">
              <span className="stat-label">
                Most Frequent Duo • {report.timeframeLabel}
              </span>
              <p className="stat-sub">
                No repeat party teammate found in {report.timeframeLabel} — pure solo queue grind.
              </p>
            </div>
          )}

          <div className="receipt-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>
                {report.player.displayName} • {report.timeframeLabel}
              </strong>
              <span className="badge-chip">{report.player.rankLabel}</span>
            </div>

            <div className="stat-grid-3">
              <div>
                <span className="stat-label">Matches / WR</span>
                <strong className="tabular-nums">
                  {report.overview.totalGames.toLocaleString('en-US')} ({report.overview.winrate.toFixed(1)}%)
                </strong>
              </div>
              <div>
                <span className="stat-label">Top Hero</span>
                <strong>{report.signatureHero?.name ?? 'N/A'}</strong>
              </div>
              <div>
                <span className="stat-label">Archetype</span>
                <strong>{report.archetype.title}</strong>
              </div>
            </div>

            <div className="receipt-actions">
              <button
                type="button"
                className="btn-primary-wrapped"
                onClick={() => onJumpToChapter('chapter-export')}
              >
                <ImageIcon size={16} aria-hidden="true" />
                <span>Export as Image</span>
              </button>

              <button
                type="button"
                className="btn-secondary-wrapped"
                onClick={handleCopySummary}
              >
                {copiedText ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                <span>{copiedText ? 'Summary Copied!' : 'Copy Text Summary'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 10 — Export to Image */}
      <section
        id="chapter-export"
        data-active={activeChapterId === 'chapter-export' ? 'true' : 'false'}
        className="story-slide slide-theme-export anim-tilt"
        aria-labelledby="heading-chapter-export"
      >
        <div className="slide-card">
          <div className="chapter-eyebrow">
            <ImageIcon size={14} aria-hidden="true" />
            <span>Chapter 12 • Shareable Poster</span>
          </div>

          <h2 id="heading-chapter-export" tabIndex={-1} className="slide-heading">
            Export Your Wrapped
          </h2>

          <div className="export-layout">
            <div className="poster-preview-wrap">
              <canvas
                ref={canvasRef}
                className="poster-canvas"
                aria-label={`Shareable Dota 2 Wrapped poster for ${report.player.displayName} (${report.timeframeLabel})`}
              />
            </div>

            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p className="slide-lead" style={{ fontSize: '1rem' }}>
                Save a crisp <strong>1080×1920 (9:16)</strong> PNG story poster of your{' '}
                <strong>{report.timeframeLabel}</strong> Dota 2 Wrapped featuring your{' '}
                {report.signatureHero?.name ?? 'top hero'} background — ready for Stories,
                Discord, or Steam.
              </p>

              <div className="receipt-actions">
                <button
                  type="button"
                  className="btn-primary-wrapped"
                  onClick={handleDownloadPoster}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  className="btn-secondary-wrapped"
                  onClick={handleCopyPoster}
                >
                  {copiedImg ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  <span>{copiedImg ? 'Image Copied!' : 'Copy Image'}</span>
                </button>
              </div>

              {imgActionError && (
                <p className="stat-sub" style={{ color: '#ffb4a8', margin: 0 }}>
                  {imgActionError}
                </p>
              )}

              <div style={{ paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                <button
                  type="button"
                  className="btn-secondary-wrapped"
                  onClick={onResetPlayer}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Unwrap Another Player</span>
                </button>
              </div>
            </div>
          </div>

          <footer className="story-footer">
            <p className="story-footnote">
              Uses public OpenDota API data. Make sure &ldquo;Expose Public Match Data&rdquo; is enabled in Dota 2 settings.
            </p>
            <p className="story-made-by">
              Made by{' '}
              <a
                href="https://github.com/MeRrai333"
                target="_blank"
                rel="noopener noreferrer"
              >
                MeRrai
              </a>
            </p>
            <nav className="story-footer-links" aria-label="Site information">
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
      </section>
    </>
  );
}
