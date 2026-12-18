import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWrappedData, parseAccountIdInput } from './api/opendota';
import { AboutPage, PrivacyPolicyPage } from './components/InfoPages';
import type { AppRoute } from './components/InfoPages';
import { LandingScreen } from './components/LandingScreen';
import { WrappedStory } from './components/WrappedStory';
import { AVAILABLE_YEARS } from './types/opendota';
import type { TimeframeOption, WrappedReport } from './types/opendota';

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/about') return '/about';
  if (clean === '/privacy') return '/privacy';
  return '/';
}

function parseTimeframeParam(raw: string | null): TimeframeOption {
  if (raw === 'all') return 'all';
  if (raw && /^\d{4}$/.test(raw)) {
    const parsed = Number(raw);
    if (AVAILABLE_YEARS.includes(parsed)) return parsed;
  }
  return AVAILABLE_YEARS[0];
}

function readInitialQuery(): { playerId: number | null; timeframe: TimeframeOption } {
  const params = new URLSearchParams(window.location.search);
  const playerParam = params.get('player');
  const yearParam = params.get('year');
  return {
    playerId: playerParam ? parseAccountIdInput(playerParam) : null,
    timeframe: parseTimeframeParam(yearParam),
  };
}

function syncUrlParams(playerId: number | null, timeframe: TimeframeOption) {
  const url = new URL(window.location.href);
  url.pathname = '/';
  if (playerId !== null) {
    url.searchParams.set('player', String(playerId));
    url.searchParams.set('year', String(timeframe));
  } else {
    url.searchParams.delete('player');
    url.searchParams.delete('year');
  }
  window.history.replaceState({}, '', url.toString());
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [initial] = useState(readInitialQuery);
  const [timeframe, setTimeframe] = useState<TimeframeOption>(initial.timeframe);
  const [report, setReport] = useState<WrappedReport | null>(null);
  const [loading, setLoading] = useState(
    initial.playerId !== null && normalizeRoute(window.location.pathname) === '/',
  );
  const [loadingTimeframe, setLoadingTimeframe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeframeError, setTimeframeError] = useState<string | null>(null);
  const didDeepLinkRef = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = normalizeRoute(window.location.pathname);
      setRoute(nextRoute);
      if (
        nextRoute === '/' &&
        !new URLSearchParams(window.location.search).get('player')
      ) {
        didDeepLinkRef.current = true;
        setReport(null);
        setError(null);
        setTimeframeError(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (route === '/about') {
      document.title = 'About — Dota 2 Wrapped';
    } else if (route === '/privacy') {
      document.title = 'Privacy Policy — Dota 2 Wrapped';
    } else {
      document.title = 'Dota 2 Wrapped — OpenDota Match Story';
    }
  }, [route]);

  const navigateTo = useCallback((target: AppRoute) => {
    const nextUrl = target === '/' ? '/' : target;
    if (window.location.pathname !== nextUrl || window.location.search) {
      window.history.pushState({}, '', nextUrl);
    }
    if (target === '/') {
      didDeepLinkRef.current = true;
      setReport(null);
      setError(null);
      setTimeframeError(null);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const loadPlayer = useCallback(
    async (accountId: number, targetTimeframe: TimeframeOption, inStory = false) => {
      if (inStory) {
        setLoadingTimeframe(true);
        setTimeframeError(null);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const nextReport = await fetchWrappedData(accountId, targetTimeframe);
        setReport(nextReport);
        setTimeframe(targetTimeframe);
        setRoute('/');
        syncUrlParams(accountId, targetTimeframe);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Failed to load player data from OpenDota.';
        if (inStory) {
          setTimeframeError(message);
        } else {
          setError(message);
          syncUrlParams(null, targetTimeframe);
        }
      } finally {
        setLoading(false);
        setLoadingTimeframe(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (didDeepLinkRef.current || initial.playerId === null || route !== '/') return;
    let active = true;
    fetchWrappedData(initial.playerId, initial.timeframe)
      .then((nextReport) => {
        if (!active) return;
        didDeepLinkRef.current = true;
        setReport(nextReport);
        setTimeframe(initial.timeframe);
        syncUrlParams(initial.playerId, initial.timeframe);
      })
      .catch((err) => {
        if (!active) return;
        didDeepLinkRef.current = true;
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load player data from OpenDota.',
        );
        syncUrlParams(null, initial.timeframe);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initial, route]);

  function handleSelectPlayer(accountId: number, selectedTimeframe: TimeframeOption) {
    void loadPlayer(accountId, selectedTimeframe, false);
  }

  function handleChangeTimeframe(nextTimeframe: TimeframeOption) {
    if (!report || nextTimeframe === report.timeframe) return;
    void loadPlayer(report.accountId, nextTimeframe, true);
  }

  function handleBackToSearch() {
    didDeepLinkRef.current = true;
    setReport(null);
    setError(null);
    setTimeframeError(null);
    syncUrlParams(null, timeframe);
  }

  if (route === '/about') {
    return <AboutPage onNavigate={navigateTo} />;
  }

  if (route === '/privacy') {
    return <PrivacyPolicyPage onNavigate={navigateTo} />;
  }

  if (report) {
    return (
      <WrappedStory
        report={report}
        loadingTimeframe={loadingTimeframe}
        timeframeError={timeframeError}
        onChangeTimeframe={handleChangeTimeframe}
        onBackToSearch={handleBackToSearch}
        onNavigate={navigateTo}
      />
    );
  }

  return (
    <LandingScreen
      initialTimeframe={timeframe}
      loading={loading}
      error={error}
      onSelectPlayer={handleSelectPlayer}
      onNavigate={navigateTo}
    />
  );
}

export default App;
