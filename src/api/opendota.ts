import type {
  ChatWheelConstant,
  OpenDotaCountBucket,
  OpenDotaCounts,
  OpenDotaHeroStat,
  OpenDotaItemConstant,
  OpenDotaMatchDetail,
  OpenDotaMatchItemsRow,
  OpenDotaPeer,
  OpenDotaPlayerHero,
  OpenDotaPlayerResponse,
  OpenDotaRecentMatch,
  OpenDotaSearchResult,
  OpenDotaTotalEntry,
  OpenDotaWinLoss,
  OpenDotaWordCloud,
  TimeframeOption,
  WrappedReport,
} from '../types/opendota';
import { buildWrappedReport } from '../utils/wrappedStats';

const API_BASE = 'https://api.opendota.com/api';
const HERO_CACHE_KEY = 'dota2_wrapped_herostats_v1';
const CHAT_WHEEL_CACHE_KEY = 'dota2_wrapped_chatwheel_v1';
const ITEMS_CACHE_KEY = 'dota2_wrapped_items_v1';
const CONSTANTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const STEAM64_OFFSET = 76561197960265728n;
const DAY_MS = 86_400_000;
const MAX_PARSED_MATCH_SAMPLE = 6;

interface PeriodSnapshot {
  wl: OpenDotaWinLoss;
  totals: OpenDotaTotalEntry[];
  heroes: OpenDotaPlayerHero[];
  counts: OpenDotaCounts;
  peers: OpenDotaPeer[];
}

interface ParsedMatchSample {
  dewards: number;
  firstBloods: number;
  sampledMatches: number;
  chatWheelCounts: Record<string, number>;
}

let heroMapMemoryCache: Record<number, OpenDotaHeroStat> | null = null;
let chatWheelMemoryCache: Record<string, ChatWheelConstant> | null = null;
let itemMapMemoryCache: Record<number, OpenDotaItemConstant> | null = null;
const playerProfileCache = new Map<number, OpenDotaPlayerResponse>();
const recentMatchesCache = new Map<number, OpenDotaRecentMatch[]>();
const matchDetailCache = new Map<number, OpenDotaMatchDetail | null>();
const matchItemsCache = new Map<string, OpenDotaMatchItemsRow[]>();
const wordCloudCache = new Map<string, OpenDotaWordCloud | null>();
const snapshotCache = new Map<string, PeriodSnapshot>();
const reportCache = new Map<string, WrappedReport>();

export class OpenDotaError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'OpenDotaError';
    this.status = status;
  }
}

export function isValidPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function parseAccountIdInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match URLs such as opendota.com/players/70388657 or dotabuff.com/players/70388657
  const urlMatch = trimmed.match(/(?:players|profiles)\/(\d{5,20})/i);
  const candidate = urlMatch ? urlMatch[1] : trimmed;

  if (!/^\d+$/.test(candidate)) return null;

  try {
    const big = BigInt(candidate);
    if (big > STEAM64_OFFSET) {
      const converted = big - STEAM64_OFFSET;
      if (converted > 0n && converted <= 4294967295n) {
        return Number(converted);
      }
      return null;
    }
    if (big > 0n && big <= 4294967295n) {
      return Number(big);
    }
    return null;
  } catch {
    return null;
  }
}

export function daysSinceYearStart(year: number, nowMs = Date.now()): number {
  const yearStartMs = Date.UTC(year, 0, 1);
  return Math.max(1, Math.ceil((nowMs - yearStartMs) / DAY_MS));
}

function buildQuery(dateDays: number | null): string {
  // significant=0 ensures Turbo and non-standard game modes are included
  return dateDays !== null
    ? `?date=${dateDays}&significant=0`
    : '?significant=0';
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new OpenDotaError(
      'Unable to reach OpenDota API. Check your internet connection and try again.',
    );
  }

  if (response.status === 429) {
    throw new OpenDotaError(
      'OpenDota rate limit reached (60 requests/min). Please wait a few seconds and retry.',
      429,
    );
  }
  if (response.status === 404) {
    throw new OpenDotaError('Player profile not found on OpenDota.', 404);
  }
  if (!response.ok) {
    throw new OpenDotaError(
      `OpenDota returned an unexpected error (${response.status}).`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

export async function fetchHeroStats(): Promise<Record<number, OpenDotaHeroStat>> {
  if (heroMapMemoryCache) return heroMapMemoryCache;

  try {
    const cachedRaw = localStorage.getItem(HERO_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as {
        timestamp: number;
        data: Record<number, OpenDotaHeroStat>;
      };
      if (Date.now() - parsed.timestamp < CONSTANTS_CACHE_TTL_MS && parsed.data) {
        heroMapMemoryCache = parsed.data;
        return parsed.data;
      }
    }
  } catch {
    // Ignore localStorage read/parse issues
  }

  const list = await fetchJson<OpenDotaHeroStat[]>(`${API_BASE}/heroStats`);
  const map: Record<number, OpenDotaHeroStat> = {};
  for (const hero of list) {
    map[hero.id] = hero;
  }
  heroMapMemoryCache = map;

  try {
    localStorage.setItem(
      HERO_CACHE_KEY,
      JSON.stringify({ timestamp: Date.now(), data: map }),
    );
  } catch {
    // Ignore quota errors
  }

  return map;
}

export async function fetchChatWheelConstants(): Promise<
  Record<string, ChatWheelConstant>
> {
  if (chatWheelMemoryCache) return chatWheelMemoryCache;

  try {
    const cachedRaw = localStorage.getItem(CHAT_WHEEL_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as {
        timestamp: number;
        data: Record<string, ChatWheelConstant>;
      };
      if (Date.now() - parsed.timestamp < CONSTANTS_CACHE_TTL_MS && parsed.data) {
        chatWheelMemoryCache = parsed.data;
        return parsed.data;
      }
    }
  } catch {
    // Ignore localStorage errors
  }

  try {
    const data = await fetchJson<Record<string, ChatWheelConstant>>(
      `${API_BASE}/constants/chat_wheel`,
    );
    const map = data && typeof data === 'object' ? data : {};
    chatWheelMemoryCache = map;
    try {
      localStorage.setItem(
        CHAT_WHEEL_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), data: map }),
      );
    } catch {
      // Ignore quota errors
    }
    return map;
  } catch {
    return {};
  }
}

export async function fetchItemConstants(): Promise<
  Record<number, OpenDotaItemConstant>
> {
  if (itemMapMemoryCache) return itemMapMemoryCache;

  try {
    const cachedRaw = localStorage.getItem(ITEMS_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as {
        timestamp: number;
        data: Record<number, OpenDotaItemConstant>;
      };
      if (Date.now() - parsed.timestamp < CONSTANTS_CACHE_TTL_MS && parsed.data) {
        itemMapMemoryCache = parsed.data;
        return parsed.data;
      }
    }
  } catch {
    // Ignore localStorage errors
  }

  try {
    const rawMap = await fetchJson<
      Record<string, { id?: number; dname?: string; qual?: string; cost?: number; img?: string }>
    >(`${API_BASE}/constants/items`);
    const map: Record<number, OpenDotaItemConstant> = {};
    if (rawMap && typeof rawMap === 'object') {
      for (const [key, entry] of Object.entries(rawMap)) {
        if (entry && typeof entry.id === 'number' && entry.id > 0) {
          map[entry.id] = {
            id: entry.id,
            key,
            dname: entry.dname,
            qual: entry.qual,
            cost: entry.cost,
            img: entry.img,
          };
        }
      }
    }
    itemMapMemoryCache = map;
    try {
      localStorage.setItem(
        ITEMS_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), data: map }),
      );
    } catch {
      // Ignore quota errors
    }
    return map;
  } catch {
    return {};
  }
}

async function fetchMatchItemsInRange(
  accountId: number,
  timeframe: TimeframeOption,
  nowMs: number,
): Promise<OpenDotaMatchItemsRow[]> {
  const cacheKey = `${accountId}:${timeframe}`;
  const cached = matchItemsCache.get(cacheKey);
  if (cached) return cached;

  const dateDays =
    timeframe === 'all' ? null : daysSinceYearStart(timeframe, nowMs);
  const baseQuery = buildQuery(dateDays);
  const projects = [
    'hero_id',
    'kills',
    'deaths',
    'assists',
    'duration',
    'multi_kills',
    'item_0',
    'item_1',
    'item_2',
    'item_3',
    'item_4',
    'item_5',
  ]
    .map((p) => `project=${p}`)
    .join('&');
  const url = `${API_BASE}/players/${accountId}/matches${baseQuery}&limit=1000&${projects}`;

  try {
    const rows = await fetchJson<OpenDotaMatchItemsRow[]>(url);
    const list = Array.isArray(rows) ? rows : [];
    const filtered =
      timeframe === 'all'
        ? list
        : list.filter((m) => {
            const startSec = Date.UTC(timeframe, 0, 1) / 1000;
            const endSec = Date.UTC(timeframe + 1, 0, 1) / 1000;
            return m.start_time >= startSec && m.start_time < endSec;
          });
    matchItemsCache.set(cacheKey, filtered);
    return filtered;
  } catch {
    return [];
  }
}

export async function searchPlayers(
  query: string,
  signal?: AbortSignal,
): Promise<OpenDotaSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const results = await fetchJson<OpenDotaSearchResult[]>(
    `${API_BASE}/search?q=${encodeURIComponent(trimmed)}`,
    signal,
  );
  return Array.isArray(results) ? results.slice(0, 6) : [];
}

async function fetchPlayerProfile(
  accountId: number,
): Promise<OpenDotaPlayerResponse> {
  const cached = playerProfileCache.get(accountId);
  if (cached) return cached;
  const profile = await fetchJson<OpenDotaPlayerResponse>(
    `${API_BASE}/players/${accountId}`,
  );
  playerProfileCache.set(accountId, profile);
  return profile;
}

async function fetchRecentMatches(
  accountId: number,
): Promise<OpenDotaRecentMatch[]> {
  const cached = recentMatchesCache.get(accountId);
  if (cached) return cached;
  const list = await fetchJson<OpenDotaRecentMatch[]>(
    `${API_BASE}/players/${accountId}/recentMatches`,
  );
  const safe = Array.isArray(list) ? list : [];
  recentMatchesCache.set(accountId, safe);
  return safe;
}

async function fetchMatchDetailSafe(
  matchId: number,
): Promise<OpenDotaMatchDetail | null> {
  if (!isValidPositiveInt(matchId)) return null;
  if (matchDetailCache.has(matchId)) {
    return matchDetailCache.get(matchId) ?? null;
  }
  try {
    const detail = await fetchJson<OpenDotaMatchDetail>(
      `${API_BASE}/matches/${matchId}`,
    );
    matchDetailCache.set(matchId, detail);
    return detail;
  } catch {
    matchDetailCache.set(matchId, null);
    return null;
  }
}

async function fetchParsedMatchSample(
  accountId: number,
  recentMatchesInRange: OpenDotaRecentMatch[],
): Promise<ParsedMatchSample> {
  const parsedCandidates = recentMatchesInRange
    .filter((m) => m.version !== null && m.version !== undefined)
    .slice(0, MAX_PARSED_MATCH_SAMPLE);

  if (parsedCandidates.length === 0) {
    return { dewards: 0, firstBloods: 0, sampledMatches: 0, chatWheelCounts: {} };
  }

  const details = await Promise.all(
    parsedCandidates.map((m) => fetchMatchDetailSafe(m.match_id)),
  );

  let dewards = 0;
  let firstBloods = 0;
  let sampledMatches = 0;
  const chatWheelCounts: Record<string, number> = {};

  details.forEach((detail, idx) => {
    if (!detail?.players) return;
    const refMatch = parsedCandidates[idx];
    const playerEntry =
      detail.players.find((p) => p.account_id === accountId) ??
      detail.players.find((p) => p.player_slot === refMatch.player_slot);

    if (!playerEntry) return;
    sampledMatches += 1;
    dewards +=
      (playerEntry.observer_kills ?? 0) + (playerEntry.sentry_kills ?? 0);
    firstBloods += playerEntry.firstblood_claimed ?? 0;

    if (Array.isArray(detail.chat)) {
      for (const chat of detail.chat) {
        if (
          chat.type === 'chatwheel' &&
          chat.key !== undefined &&
          chat.key !== null &&
          chat.player_slot === playerEntry.player_slot
        ) {
          const key = String(chat.key);
          chatWheelCounts[key] = (chatWheelCounts[key] ?? 0) + 1;
        }
      }
    }
  });

  return { dewards, firstBloods, sampledMatches, chatWheelCounts };
}

async function fetchWordCloudSafe(
  accountId: number,
  dateDays: number | null,
): Promise<OpenDotaWordCloud | null> {
  const cacheKey = `${accountId}:${dateDays ?? 'all'}`;
  if (wordCloudCache.has(cacheKey)) {
    return wordCloudCache.get(cacheKey) ?? null;
  }
  try {
    const wc = await fetchJson<OpenDotaWordCloud>(
      `${API_BASE}/players/${accountId}/wordcloud${buildQuery(dateDays)}`,
    );
    wordCloudCache.set(cacheKey, wc);
    return wc;
  } catch {
    wordCloudCache.set(cacheKey, null);
    return null;
  }
}

async function fetchPeriodSnapshot(
  accountId: number,
  dateDays: number | null,
): Promise<PeriodSnapshot> {
  const cacheKey = `${accountId}:${dateDays ?? 'all'}`;
  const cached = snapshotCache.get(cacheKey);
  if (cached) return cached;

  const query = buildQuery(dateDays);
  const [wl, totals, heroes, counts, peers] = await Promise.all([
    fetchJson<OpenDotaWinLoss>(`${API_BASE}/players/${accountId}/wl${query}`),
    fetchJson<OpenDotaTotalEntry[]>(
      `${API_BASE}/players/${accountId}/totals${query}`,
    ),
    fetchJson<OpenDotaPlayerHero[]>(
      `${API_BASE}/players/${accountId}/heroes${query}`,
    ),
    fetchJson<OpenDotaCounts>(`${API_BASE}/players/${accountId}/counts${query}`),
    fetchJson<OpenDotaPeer[]>(`${API_BASE}/players/${accountId}/peers${query}`),
  ]);

  const snapshot: PeriodSnapshot = {
    wl: wl ?? { win: 0, lose: 0 },
    totals: Array.isArray(totals) ? totals : [],
    heroes: Array.isArray(heroes) ? heroes : [],
    counts: counts ?? {},
    peers: Array.isArray(peers) ? peers : [],
  };
  snapshotCache.set(cacheKey, snapshot);
  return snapshot;
}

function subtractCountRecord(
  startMap?: Record<string, OpenDotaCountBucket>,
  endMap?: Record<string, OpenDotaCountBucket>,
): Record<string, OpenDotaCountBucket> | undefined {
  if (!startMap) return undefined;
  const out: Record<string, OpenDotaCountBucket> = {};
  for (const [key, startBucket] of Object.entries(startMap)) {
    const endBucket = endMap?.[key];
    const games = Math.max(0, startBucket.games - (endBucket?.games ?? 0));
    const win = Math.max(0, startBucket.win - (endBucket?.win ?? 0));
    if (games > 0) {
      out[key] = { games, win: Math.min(games, win) };
    }
  }
  return out;
}

function subtractSnapshots(
  start: PeriodSnapshot,
  end: PeriodSnapshot,
): PeriodSnapshot {
  const wl: OpenDotaWinLoss = {
    win: Math.max(0, (start.wl.win || 0) - (end.wl.win || 0)),
    lose: Math.max(0, (start.wl.lose || 0) - (end.wl.lose || 0)),
  };

  const endTotalsMap = new Map(end.totals.map((t) => [t.field, t]));
  const totals: OpenDotaTotalEntry[] = start.totals.map((entry) => {
    const endEntry = endTotalsMap.get(entry.field);
    return {
      field: entry.field,
      n: Math.max(0, entry.n - (endEntry?.n ?? 0)),
      sum: Math.max(0, entry.sum - (endEntry?.sum ?? 0)),
    };
  });

  const endHeroesMap = new Map(end.heroes.map((h) => [h.hero_id, h]));
  const heroes: OpenDotaPlayerHero[] = start.heroes
    .map((h) => {
      const e = endHeroesMap.get(h.hero_id);
      const games = Math.max(0, h.games - (e?.games ?? 0));
      const win = Math.min(games, Math.max(0, h.win - (e?.win ?? 0)));
      const withGames = Math.max(0, h.with_games - (e?.with_games ?? 0));
      const withWin = Math.min(
        withGames,
        Math.max(0, h.with_win - (e?.with_win ?? 0)),
      );
      const againstGames = Math.max(
        0,
        h.against_games - (e?.against_games ?? 0),
      );
      const againstWin = Math.min(
        againstGames,
        Math.max(0, h.against_win - (e?.against_win ?? 0)),
      );
      return {
        ...h,
        games,
        win,
        with_games: withGames,
        with_win: withWin,
        against_games: againstGames,
        against_win: againstWin,
      };
    })
    .filter((h) => h.games > 0 || h.against_games > 0);

  const counts: OpenDotaCounts = {
    leaver_status: subtractCountRecord(
      start.counts.leaver_status,
      end.counts.leaver_status,
    ),
    game_mode: subtractCountRecord(start.counts.game_mode, end.counts.game_mode),
    lobby_type: subtractCountRecord(
      start.counts.lobby_type,
      end.counts.lobby_type,
    ),
    lane_role: subtractCountRecord(start.counts.lane_role, end.counts.lane_role),
    region: subtractCountRecord(start.counts.region, end.counts.region),
    patch: subtractCountRecord(start.counts.patch, end.counts.patch),
    is_radiant: subtractCountRecord(
      start.counts.is_radiant,
      end.counts.is_radiant,
    ),
  };

  const endPeersMap = new Map(end.peers.map((p) => [p.account_id, p]));
  const peers: OpenDotaPeer[] = start.peers
    .map((p) => {
      const e = endPeersMap.get(p.account_id);
      const games = Math.max(0, p.games - (e?.games ?? 0));
      const win = Math.min(games, Math.max(0, p.win - (e?.win ?? 0)));
      const withGames = Math.max(0, p.with_games - (e?.with_games ?? 0));
      const withWin = Math.min(
        withGames,
        Math.max(0, p.with_win - (e?.with_win ?? 0)),
      );
      const againstGames = Math.max(
        0,
        p.against_games - (e?.against_games ?? 0),
      );
      const againstWin = Math.min(
        againstGames,
        Math.max(0, p.against_win - (e?.against_win ?? 0)),
      );
      return {
        ...p,
        games,
        win,
        with_games: withGames,
        with_win: withWin,
        against_games: againstGames,
        against_win: againstWin,
        with_gpm_sum: Math.max(
          0,
          (p.with_gpm_sum ?? 0) - (e?.with_gpm_sum ?? 0),
        ),
        with_xpm_sum: Math.max(
          0,
          (p.with_xpm_sum ?? 0) - (e?.with_xpm_sum ?? 0),
        ),
      };
    })
    .filter((p) => p.with_games > 0);

  return { wl, totals, heroes, counts, peers };
}

export async function fetchWrappedData(
  accountId: number,
  timeframe: TimeframeOption,
): Promise<WrappedReport> {
  if (!isValidPositiveInt(accountId)) {
    throw new OpenDotaError('Invalid Steam account ID.');
  }
  const cacheKey = `${accountId}:${timeframe}`;
  const cached = reportCache.get(cacheKey);
  if (cached) return cached;

  const nowMs = Date.now();
  const currentYear = new Date(nowMs).getUTCFullYear();

  const snapshotPromise: Promise<PeriodSnapshot> = (() => {
    if (timeframe === 'all') {
      return fetchPeriodSnapshot(accountId, null);
    }
    if (timeframe >= currentYear) {
      return fetchPeriodSnapshot(
        accountId,
        daysSinceYearStart(currentYear, nowMs),
      );
    }
    const startDays = daysSinceYearStart(timeframe, nowMs);
    const endDays = daysSinceYearStart(timeframe + 1, nowMs);
    return Promise.all([
      fetchPeriodSnapshot(accountId, startDays),
      fetchPeriodSnapshot(accountId, endDays),
    ]).then(([startSnap, endSnap]) => subtractSnapshots(startSnap, endSnap));
  })();

  const wordCloudDays =
    timeframe === 'all'
      ? null
      : daysSinceYearStart(Math.min(timeframe, currentYear), nowMs);

  const [
    player,
    snapshot,
    recentMatchesRaw,
    heroMap,
    chatWheelConstants,
    itemMap,
    matchItems,
    wordCloud,
  ] = await Promise.all([
    fetchPlayerProfile(accountId),
    snapshotPromise,
    fetchRecentMatches(accountId),
    fetchHeroStats(),
    fetchChatWheelConstants(),
    fetchItemConstants(),
    fetchMatchItemsInRange(accountId, timeframe, nowMs),
    fetchWordCloudSafe(accountId, wordCloudDays),
  ]);

  if (!player?.profile?.account_id) {
    throw new OpenDotaError(
      `No OpenDota profile found for ID ${accountId}. Make sure the account ID is valid.`,
      404,
    );
  }

  const totalGames = (snapshot.wl.win || 0) + (snapshot.wl.lose || 0);
  if (totalGames === 0) {
    const windowText =
      timeframe === 'all' ? 'all-time history' : `year ${timeframe}`;
    throw new OpenDotaError(
      `No public match data found for ${player.profile.personaname || accountId} in ${windowText}. Try another year or "All Time".`,
    );
  }

  const recentMatches =
    timeframe === 'all'
      ? recentMatchesRaw
      : recentMatchesRaw.filter((m) => {
          const startSec = Date.UTC(timeframe, 0, 1) / 1000;
          const endSec = Date.UTC(timeframe + 1, 0, 1) / 1000;
          return m.start_time >= startSec && m.start_time < endSec;
        });

  const parsedSample = await fetchParsedMatchSample(accountId, recentMatches);

  const report = buildWrappedReport({
    accountId,
    timeframe,
    player,
    wl: snapshot.wl,
    totals: snapshot.totals,
    heroes: snapshot.heroes,
    counts: snapshot.counts,
    peers: snapshot.peers,
    recentMatches,
    heroMap,
    dewards: parsedSample.dewards,
    dewardsSampledMatches: parsedSample.sampledMatches,
    firstBloods: parsedSample.firstBloods,
    firstBloodSampledMatches: parsedSample.sampledMatches,
    chatWheelCounts: parsedSample.chatWheelCounts,
    chatWheelConstants,
    itemMap,
    matchItems,
    wordCloud,
  });

  reportCache.set(cacheKey, report);
  return report;
}
