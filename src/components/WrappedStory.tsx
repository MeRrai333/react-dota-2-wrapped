import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { AVAILABLE_YEARS } from '../types/opendota';
import type { TimeframeOption, WrappedReport } from '../types/opendota';
import { ChapterSlides } from './ChapterSlides';
import type { AppRoute } from './InfoPages';
import { STORY_CHAPTERS } from '../utils/chapters';
import '../styles/wrapped.css';

interface WrappedStoryProps {
  report: WrappedReport;
  loadingTimeframe: boolean;
  timeframeError: string | null;
  onChangeTimeframe: (timeframe: TimeframeOption) => void;
  onBackToSearch: () => void;
  onNavigate: (path: AppRoute) => void;
}

const TIMEFRAMES: Array<{ value: TimeframeOption; shortLabel: string }> = [
  ...AVAILABLE_YEARS.map((year) => ({ value: year, shortLabel: String(year) })),
  { value: 'all', shortLabel: 'All' },
];

export function WrappedStory({
  report,
  loadingTimeframe,
  timeframeError,
  onChangeTimeframe,
  onBackToSearch,
  onNavigate,
}: WrappedStoryProps) {
  const scrollerRef = useRef<HTMLElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Reset scroll to top when switching players
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) {
      scroller.scrollTo({ top: 0, behavior: 'auto' });
      setActiveIndex(0);
    }
  }, [report.accountId]);

  // 1) Scroll snap state sync: IntersectionObserver during scroll + scrollsnapchange when settled
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const slides = Array.from(
      scroller.querySelectorAll<HTMLElement>('.story-slide'),
    );
    if (slides.length === 0) return;

    const supportsSnapChange = 'onscrollsnapchange' in HTMLElement.prototype;
    const handleSnapChange = (event: Event) => {
      const snapEvent = event as Event & { snapTargetBlock?: Element | null };
      const target = snapEvent.snapTargetBlock;
      if (!target) return;
      const idx = slides.findIndex((slide) => slide === target);
      if (idx >= 0) setActiveIndex(idx);
    };

    if (supportsSnapChange) {
      scroller.addEventListener('scrollsnapchange', handleSnapChange);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0.4;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const idx = slides.findIndex((slide) => slide === entry.target);
            if (idx >= 0) {
              bestRatio = entry.intersectionRatio;
              bestIdx = idx;
            }
          }
        }
        if (bestIdx >= 0) {
          setActiveIndex(bestIdx);
        }
      },
      {
        root: scroller,
        threshold: [0.45, 0.7],
      },
    );

    slides.forEach((slide) => observer.observe(slide));
    return () => {
      observer.disconnect();
      if (supportsSnapChange) {
        scroller.removeEventListener('scrollsnapchange', handleSnapChange);
      }
    };
  }, [report.accountId, report.timeframe]);

  // 2) Scroll progress indicator fallback when CSS scroll-timeline + timeline-scope isn't supported
  useEffect(() => {
    const scroller = scrollerRef.current;
    const fill = progressFillRef.current;
    if (!scroller || !fill) return;

    const nativeSupported =
      CSS.supports('animation-timeline', 'scroll()') &&
      CSS.supports('timeline-scope', '--story-scroll');
    if (nativeSupported) return;

    const updateProgress = () => {
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      const ratio = maxScroll > 0 ? scroller.scrollTop / maxScroll : 0;
      fill.style.transform = `scaleX(${Math.max(0.04, Math.min(1, ratio))})`;
    };

    updateProgress();
    scroller.addEventListener('scroll', updateProgress, { passive: true });
    return () => scroller.removeEventListener('scroll', updateProgress);
  }, [report.accountId, report.timeframe]);

  function jumpToChapter(chapterId: string, focusHeading = false) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const section = scroller.querySelector<HTMLElement>(`#${chapterId}`);
    if (!section) return;

    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const idx = STORY_CHAPTERS.findIndex((c) => c.id === chapterId);
    if (idx >= 0) setActiveIndex(idx);

    if (focusHeading) {
      const heading = section.querySelector<HTMLElement>('h1, h2');
      heading?.focus({ preventScroll: true });
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowDown' || event.key === 'PageDown') {
      const next = Math.min(STORY_CHAPTERS.length - 1, activeIndex + 1);
      if (next !== activeIndex) {
        event.preventDefault();
        jumpToChapter(STORY_CHAPTERS[next].id);
      }
    } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      const prev = Math.max(0, activeIndex - 1);
      if (prev !== activeIndex) {
        event.preventDefault();
        jumpToChapter(STORY_CHAPTERS[prev].id);
      }
    }
  }

  return (
    <div className="story-shell">
      <div className="story-progress-track" aria-hidden="true">
        <div className="story-progress-fill" ref={progressFillRef} />
      </div>

      <header className="story-topbar">
        <div className="story-topbar-group">
          <button
            type="button"
            className="topbar-pill"
            onClick={onBackToSearch}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Change Player</span>
          </button>

          <div className="topbar-pill">
            {report.player.avatarUrl && (
              <img
                src={report.player.avatarUrl}
                alt=""
                className="topbar-avatar"
              />
            )}
            <span>{report.player.displayName}</span>
          </div>
        </div>

        <div className="story-topbar-group">
          <div className="topbar-timeframe" role="group" aria-label="Switch timeframe">
            {TIMEFRAMES.map((tf) => (
              <button
                key={String(tf.value)}
                type="button"
                className="topbar-tf-btn"
                aria-pressed={report.timeframe === tf.value}
                disabled={loadingTimeframe}
                onClick={() => onChangeTimeframe(tf.value)}
              >
                {tf.shortLabel}
              </button>
            ))}
          </div>

          <div className="topbar-pill tabular-nums" aria-live="polite">
            {loadingTimeframe ? (
              <Loader2 size={14} className="spin-icon" aria-hidden="true" />
            ) : (
              <span>
                {String(activeIndex + 1).padStart(2, '0')} /{' '}
                {String(STORY_CHAPTERS.length).padStart(2, '0')}
              </span>
            )}
          </div>
        </div>
      </header>

      {timeframeError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: '4rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 55,
            maxWidth: 520,
            padding: '0.65rem 1rem',
            borderRadius: '12px',
            background: 'rgba(180, 30, 30, 0.92)',
            border: '1px solid rgba(255, 160, 160, 0.4)',
            color: '#fff',
            fontSize: '0.84rem',
          }}
        >
          {timeframeError}
        </div>
      )}

      <nav className="chapter-rail" aria-label="Story chapters">
        <ul>
          {STORY_CHAPTERS.map((chapter, idx) => (
            <li key={chapter.id}>
              <button
                type="button"
                className="chapter-dot-btn"
                aria-label={`Jump to ${chapter.label}`}
                aria-current={activeIndex === idx ? 'location' : undefined}
                title={chapter.label}
                onClick={() => jumpToChapter(chapter.id, true)}
              >
                <span className="chapter-dot-core" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <main
        ref={scrollerRef}
        className="story-scroller"
        tabIndex={0}
        aria-label="Dota 2 Wrapped Story"
        onKeyDown={handleKeyDown}
      >
        <ChapterSlides
          report={report}
          activeChapterId={STORY_CHAPTERS[activeIndex]?.id ?? STORY_CHAPTERS[0].id}
          onJumpToChapter={(id) => jumpToChapter(id, true)}
          onResetPlayer={onBackToSearch}
          onNavigate={onNavigate}
        />
      </main>
    </div>
  );
}
