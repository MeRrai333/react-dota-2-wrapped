import type {
  OpenDotaCountBucket,
  OpenDotaCounts,
  OpenDotaHeroStat,
  OpenDotaItemConstant,
  OpenDotaMatchItemsRow,
  OpenDotaPatchConstant,
  OpenDotaPeer,
  OpenDotaPlayerHero,
  OpenDotaPlayerResponse,
  OpenDotaRecentMatch,
  OpenDotaSearchResult,
  OpenDotaTotalEntry,
  OpenDotaWinLoss,
  TimeframeOption,
  WrappedReport,
} from '../types/opendota';
import { buildWrappedReport } from '../utils/wrappedStats';

const API_BASE = 'https://api.opendota.com/api';
const HERO_CACHE_KEY = 'dota2_wrapped_herostats_v1';
const ITEMS_CACHE_KEY = 'dota2_wrapped_items_v1';
const PATCH_CACHE_KEY = 'dota2_wrapped_patches_v1';
const REGION_CACHE_KEY = 'dota2_wrapped_regions_v1';
const CONSTANTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const STEAM64_OFFSET = 76561197960265728n;
const DAY_MS = 86_400_000;
const MATCH_PAGE_SIZE = 1000;
const MAX_MATCH_PAGES = 10;

interface PeriodSnapshot {
  wl: OpenDotaWinLoss;
  totals: OpenDotaTotalEntry[];
  heroes: OpenDotaPlayerHero[];
  counts: OpenDotaCounts;
  peers: OpenDotaPeer[];
}

let heroMapMemoryCache: Record<number, OpenDotaHeroStat> | null = null;
let itemMapMemoryCache: Record<number, OpenDotaItemConstant> | null = null;
let patchMapMemoryCache: Record<string, string> | null = null;
let regionMapMemoryCache: Record<string, string> | null = null;
const playerProfileCache = new Map<number, OpenDotaPlayerResponse>();
const recentMatchesCache = new Map<number, OpenDotaRecentMatch[]>();
const matchItemsCache = new Map<string, OpenDotaMatchItemsRow[]>();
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

function readConstantCache<T>(key: string): T | null {
  try {
    const cachedRaw = localStorage.getItem(key);
    if (!cachedRaw) return null;
    const parsed = JSON.parse(cachedRaw) as { timestamp: number; data: T };
    if (Date.now() - parsed.timestamp < CONSTANTS_CACHE_TTL_MS && parsed.data) {
      return parsed.data;
    }
  } catch {
    // Ignore localStorage read/parse issues
  }
  return null;
}

function writeConstantCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ timestamp: Date.now(), data }));
  } catch {
    // Ignore quota errors
  }
}

export async function fetchHeroStats(): Promise<Record<number, OpenDotaHeroStat>> {
  if (heroMapMemoryCache) return heroMapMemoryCache;

  const cached = readConstantCache<Record<number, OpenDotaHeroStat>>(HERO_CACHE_KEY);
  if (cached) {
    heroMapMemoryCache = cached;
    return cached;
  }

  const list = await fetchJson<OpenDotaHeroStat[]>(`${API_BASE}/heroStats`);
  const map: Record<number, OpenDotaHeroStat> = {};
  for (const hero of list) {
    map[hero.id] = hero;
  }
  heroMapMemoryCache = map;
  writeConstantCache(HERO_CACHE_KEY, map);
  return map;
}

export async function fetchPatchConstants(): Promise<Record<string, string>> {
  if (patchMapMemoryCache) return patchMapMemoryCache;

  const cached = readConstantCache<Record<string, string>>(PATCH_CACHE_KEY);
  if (cached) {
    patchMapMemoryCache = cached;
    return cached;
  }

  try {
    const list = await fetchJson<OpenDotaPatchConstant[]>(
      `${API_BASE}/constants/patch`,
    );
    const map: Record<string, string> = {};
    if (Array.isArray(list)) {
      for (const patch of list) {
        if (patch && typeof patch.id === 'number' && patch.name) {
          map[String(patch.id)] = patch.name;
        }
      }
    }
    patchMapMemoryCache = map;
    writeConstantCache(PATCH_CACHE_KEY, map);
    return map;
  } catch {
    return {};
  }
}

export async function fetchRegionConstants(): Promise<Record<string, string>> {
  if (regionMapMemoryCache) return regionMapMemoryCache;

  const cached = readConstantCache<Record<string, string>>(REGION_CACHE_KEY);
  if (cached) {
    regionMapMemoryCache = cached;
    return cached;
  }

  try {
    const data = await fetchJson<Record<string, string>>(
      `${API_BASE}/constants/region`,
    );
    const map = data && typeof data === 'object' ? data : {};
    regionMapMemoryCache = map;
    writeConstantCache(REGION_CACHE_KEY, map);
    return map;
  } catch {
    return {};
  }
}

export async function fetchItemConstants(): Promise<
  Record<number, OpenDotaItemConstant>
> {
  if (itemMapMemoryCache) return itemMapMemoryCache;

  const cached = readConstantCache<Record<number, OpenDotaItemConstant>>(ITEMS_CACHE_KEY);
  if (cached) {
    itemMapMemoryCache = cached;
    return cached;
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
    writeConstantCache(ITEMS_CACHE_KEY, map);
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

  const dateDays = daysSinceYearStart(timeframe, nowMs);
  const baseQuery = buildQuery(dateDays);
  const yearStartSec = Date.UTC(timeframe, 0, 1) / 1000;
  const yearEndSec = Date.UTC(timeframe + 1, 0, 1) / 1000;
  const projects = [
    'hero_id',
    'kills',
    'deaths',
    'assists',
    'duration',
    'item_0',
    'item_1',
    'item_2',
    'item_3',
    'item_4',
    'item_5',
  ]
    .map((p) => `project=${p}`)
    .join('&');

  const collected: OpenDotaMatchItemsRow[] = [];

  for (let page = 0; page < MAX_MATCH_PAGES; page += 1) {
    const offset = page * MATCH_PAGE_SIZE;
    const url = `${API_BASE}/players/${accountId}/matches${baseQuery}&limit=${MATCH_PAGE_SIZE}&offset=${offset}&${projects}`;

    try {
      const rows = await fetchJson<OpenDotaMatchItemsRow[]>(url);
      if (!Array.isArray(rows) || rows.length === 0) break;

      for (const m of rows) {
        if (m.start_time >= yearStartSec && m.start_time < yearEndSec) {
          collected.push(m);
        }
      }

      const oldestInPage = rows[rows.length - 1];
      if (
        rows.length < MATCH_PAGE_SIZE ||
        (oldestInPage && oldestInPage.start_time < yearStartSec)
      ) {
        break;
      }
    } catch {
      // Keep any pages collected so far if a later page hits a transient error
      break;
    }
  }

  matchItemsCache.set(cacheKey, collected);
  return collected;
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

  const [
    player,
    snapshot,
    recentMatchesRaw,
    heroMap,
    itemMap,
    patchMap,
    regionMap,
    matchItems,
  ] = await Promise.all([
    fetchPlayerProfile(accountId),
    snapshotPromise,
    fetchRecentMatches(accountId),
    fetchHeroStats(),
    fetchItemConstants(),
    fetchPatchConstants(),
    fetchRegionConstants(),
    fetchMatchItemsInRange(accountId, timeframe, nowMs),
  ]);

  if (!player?.profile?.account_id) {
    throw new OpenDotaError(
      `No OpenDota profile found for ID ${accountId}. Make sure the account ID is valid.`,
      404,
    );
  }

  const totalGames = (snapshot.wl.win || 0) + (snapshot.wl.lose || 0);
  if (totalGames === 0) {
    throw new OpenDotaError(
      `No public match data found for ${player.profile.personaname || accountId} in year ${timeframe}. Try another year.`,
    );
  }

  const startSec = Date.UTC(timeframe, 0, 1) / 1000;
  const endSec = Date.UTC(timeframe + 1, 0, 1) / 1000;
  const recentMatches = recentMatchesRaw.filter(
    (m) => m.start_time >= startSec && m.start_time < endSec,
  );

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
    itemMap,
    patchMap,
    regionMap,
    matchItems,
  });

  reportCache.set(cacheKey, report);
  return report;
}
