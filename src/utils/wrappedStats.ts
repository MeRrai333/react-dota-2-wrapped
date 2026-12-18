import type {
  ChatWheelConstant,
  HeroHighlight,
  HeroLossHighlight,
  ItemHighlight,
  LaneBreakdownEntry,
  MatchRecordHighlight,
  NemesisLossHighlight,
  OpenDotaCounts,
  OpenDotaHeroStat,
  OpenDotaItemConstant,
  OpenDotaMatchItemsRow,
  OpenDotaPeer,
  OpenDotaPlayerHero,
  OpenDotaPlayerResponse,
  OpenDotaRecentMatch,
  OpenDotaTotalEntry,
  OpenDotaWinLoss,
  OpenDotaWordCloud,
  RecentMatchSummary,
  RoleBreakdownEntry,
  TimeframeOption,
  TopChatWheelEntry,
  WrappedReport,
} from '../types/opendota';

const STEAM_ASSET_BASE = 'https://cdn.cloudflare.steamstatic.com';
const HERO_RENDER_BASE = `${STEAM_ASSET_BASE}/apps/dota2/videos/dota_react/heroes/renders`;
const PROXY_PREFIX = '/steam-cdn';

const RANK_MEDALS = [
  'Uncalibrated',
  'Herald',
  'Guardian',
  'Crusader',
  'Archon',
  'Legend',
  'Ancient',
  'Divine',
  'Immortal',
];

const LANE_ROLE_LABELS: Record<string, string> = {
  '1': 'Safe Lane',
  '2': 'Mid Lane',
  '3': 'Offlane',
  '4': 'Jungle / Roam',
};

const IGNORED_CONSUMABLE_KEYS = new Set([
  'tango',
  'tango_single',
  'flask',
  'clarity',
  'enchanted_mango',
  'faerie_fire',
  'tpscroll',
  'ward_observer',
  'ward_sentry',
  'ward_dispenser',
  'dust',
  'smoke_of_deceit',
  'blood_grenade',
  'branches',
  'famango',
  'great_famango',
  'greater_famango',
  'royale_with_cheese',
  'cheese',
  'aegis',
  'refresher_shard',
  'tome_of_knowledge',
  'ability_base',
]);

function isConsumableOrIgnoredItem(item?: OpenDotaItemConstant): boolean {
  if (!item || !item.dname) return true;
  if (item.qual === 'consumable') return true;
  if (item.key.startsWith('recipe_')) return true;
  return IGNORED_CONSUMABLE_KEYS.has(item.key);
}

export function sanitizeHttpsUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function heroImageUrl(path?: string | null): string {
  if (!path) return '';
  const clean = path.replace(/\?$/, '').trim();
  if (!clean) return '';
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return sanitizeHttpsUrl(clean) ?? '';
  }
  if (!clean.startsWith('/') || clean.startsWith('//') || clean.includes('..')) {
    return '';
  }
  return `${STEAM_ASSET_BASE}${clean}`;
}

export function heroFullBodyUrl(heroName?: string | null): string {
  if (!heroName) return '';
  const shortName = heroName.replace(/^npc_dota_hero_/, '').trim();
  return /^[a-z0-9_]+$/i.test(shortName)
    ? `${HERO_RENDER_BASE}/${shortName}.png`
    : '';
}

export function heroImageProxyPath(path?: string | null): string {
  if (!path) return '';
  const clean = path.replace(/\?.*$/, '').trim();
  if (
    !clean.startsWith('/') ||
    clean.startsWith('//') ||
    clean.includes('..') ||
    clean.includes('\\')
  ) {
    return '';
  }
  return `${PROXY_PREFIX}${clean}`;
}

export function heroFullBodyProxyPath(heroName?: string | null): string {
  if (!heroName) return '';
  const shortName = heroName.replace(/^npc_dota_hero_/, '').trim();
  return /^[a-z0-9_]+$/i.test(shortName)
    ? `${PROXY_PREFIX}/apps/dota2/videos/dota_react/heroes/renders/${shortName}.png`
    : '';
}

function humanizeChatWheelName(raw: string): string {
  return raw
    .replace(/^All_/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
}

export function formatChatWheelLabel(
  key: string,
  constants: Record<string, ChatWheelConstant>,
  heroMap: Record<number, OpenDotaHeroStat>,
): string {
  const entry = constants[key];
  if (entry) {
    if (entry.message && !entry.message.startsWith('dota_chatwheel_')) {
      return entry.message;
    }
    if (entry.label && !entry.label.startsWith('dota_chatwheel_')) {
      return entry.label;
    }
    if (entry.name) {
      return humanizeChatWheelName(entry.name);
    }
  }

  if (/^\d+$/.test(key)) {
    const num = Number(key);
    if (num >= 100000) {
      const heroId = Math.floor(num / 1000);
      const lineNum = num % 1000;
      const hero = heroMap[heroId];
      if (hero) {
        return `${hero.localized_name} Voice #${lineNum}`;
      }
    }
  }

  return `Chat Wheel #${key}`;
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(value) >= 10_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return Math.round(value).toLocaleString('en-US');
}

export function formatHours(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.round(seconds / 3600);
}

export function formatDurationMMSS(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDurationLong(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatShortDate(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) return '';
  return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRankTier(
  rankTier?: number | null,
  leaderboardRank?: number | null,
): string {
  if (leaderboardRank && leaderboardRank > 0) {
    return `Immortal #${leaderboardRank.toLocaleString('en-US')}`;
  }
  if (!rankTier || rankTier < 10) return 'Uncalibrated';
  const tier = Math.floor(rankTier / 10);
  const star = rankTier % 10;
  const medal = RANK_MEDALS[tier] ?? 'Uncalibrated';
  if (tier >= 8) return medal;
  return star > 0 ? `${medal} ${star}` : medal;
}

export function getTimeframeLabel(timeframe: TimeframeOption): string {
  return timeframe === 'all' ? 'All Time' : String(timeframe);
}

function safeDiv(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

function getTotal(
  totalsMap: Map<string, OpenDotaTotalEntry>,
  field: string,
): { sum: number; n: number; avg: number } {
  const entry = totalsMap.get(field);
  if (!entry) return { sum: 0, n: 0, avg: 0 };
  return {
    sum: Number.isFinite(entry.sum) ? entry.sum : 0,
    n: Number.isFinite(entry.n) ? entry.n : 0,
    avg: safeDiv(entry.sum, entry.n),
  };
}

function buildFunTimeComparison(hours: number): string {
  if (hours <= 0) return 'Just getting warmed up in the fountain.';
  const movies = Math.max(1, Math.round(hours / 2.2));
  if (hours < 24) {
    return `Roughly ${movies} feature-length movies spent defending the Ancient.`;
  }
  const lotrMarathons = (hours / 11.4).toFixed(1).replace(/\.0$/, '');
  if (hours < 200) {
    return `That's ${lotrMarathons} Lord of the Rings Extended marathons back-to-back.`;
  }
  const flights = Math.max(1, Math.round(hours / 12));
  return `Enough time to fly New York → Tokyo ${flights.toLocaleString('en-US')} times.`;
}

function deriveArchetype(params: {
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  avgGpm: number;
  avgHeroDamage: number;
  avgTowerDamage: number;
  avgObserverWards: number;
  avgPings: number;
  winrate: number;
}): { title: string; tagline: string; badge: string } {
  const {
    avgKills,
    avgDeaths,
    avgAssists,
    avgGpm,
    avgHeroDamage,
    avgTowerDamage,
    avgObserverWards,
    avgPings,
    winrate,
  } = params;

  if (avgObserverWards >= 5.5 && avgAssists >= 11) {
    return {
      title: 'The Vision Architect',
      tagline: 'Every dark corner of the map bends to your ward game and saves.',
      badge: 'MAP CONTROL',
    };
  }
  if (avgTowerDamage >= 3200) {
    return {
      title: 'The Siege Engine',
      tagline: 'While everyone else chased kills, you deleted buildings and closed games.',
      badge: 'OBJECTIVES',
    };
  }
  if (avgGpm >= 540 && avgKills >= 7.5) {
    return {
      title: 'The Net-Worth Tyrant',
      tagline: 'Creep waves tremble when you rotate. Peak efficiency, ruthless scaling.',
      badge: 'HYPERCARRY',
    };
  }
  if (avgHeroDamage >= 22000 || avgKills >= 9) {
    return {
      title: 'The Teamfight Menace',
      tagline: 'First to blink in, last to stop swinging. Pure kinetic pressure.',
      badge: 'BRAWLER',
    };
  }
  if (avgAssists >= 12.5) {
    return {
      title: 'The Tempo Maestro',
      tagline: 'Every smoke gank and counter-TP started with your fingerprint on it.',
      badge: 'PLAYMAKER',
    };
  }
  if (avgPings >= 45 || avgDeaths >= 7.5) {
    return {
      title: 'The Beautiful Chaos',
      tagline: 'High-octane pings, fearless initiations, zero hesitation on the buyback.',
      badge: 'UNFILTERED',
    };
  }
  if (winrate >= 53) {
    return {
      title: 'The Quiet Closer',
      tagline: 'Consistent lanes, disciplined positioning, steady MMR upward.',
      badge: 'CONSISTENCY',
    };
  }
  return {
    title: 'The Trenches Survivor',
    tagline: 'Win or lose, you queued right back up for one more game.',
    badge: 'GRINDER',
  };
}

export function buildWrappedReport(input: {
  accountId: number;
  timeframe: TimeframeOption;
  player: OpenDotaPlayerResponse;
  wl: OpenDotaWinLoss;
  totals: OpenDotaTotalEntry[];
  heroes: OpenDotaPlayerHero[];
  counts: OpenDotaCounts;
  peers: OpenDotaPeer[];
  recentMatches: OpenDotaRecentMatch[];
  heroMap: Record<number, OpenDotaHeroStat>;
  dewards: number;
  dewardsSampledMatches: number;
  firstBloods: number;
  firstBloodSampledMatches: number;
  chatWheelCounts: Record<string, number>;
  chatWheelConstants: Record<string, ChatWheelConstant>;
  itemMap: Record<number, OpenDotaItemConstant>;
  matchItems: OpenDotaMatchItemsRow[];
  wordCloud: OpenDotaWordCloud | null;
}): WrappedReport {
  const {
    accountId,
    timeframe,
    player,
    wl,
    totals,
    heroes,
    counts,
    peers,
    recentMatches,
    heroMap,
    dewards,
    dewardsSampledMatches,
    firstBloods,
    firstBloodSampledMatches,
    chatWheelCounts,
    chatWheelConstants,
    itemMap,
    matchItems,
    wordCloud,
  } = input;

  const wins = Math.max(0, wl.win || 0);
  const losses = Math.max(0, wl.lose || 0);
  const totalGames = wins + losses;
  const winrate = safeDiv(wins * 100, totalGames);

  const totalsMap = new Map<string, OpenDotaTotalEntry>();
  for (const item of totals) {
    if (item?.field) totalsMap.set(item.field, item);
  }

  const duration = getTotal(totalsMap, 'duration');
  const totalHours = formatHours(duration.sum);
  const totalDays = Math.round((duration.sum / 86400) * 10) / 10;
  const avgDurationSec = duration.avg;

  const kills = getTotal(totalsMap, 'kills');
  const deaths = getTotal(totalsMap, 'deaths');
  const assists = getTotal(totalsMap, 'assists');
  const kda = getTotal(totalsMap, 'kda');
  const gpm = getTotal(totalsMap, 'gold_per_min');
  const xpm = getTotal(totalsMap, 'xp_per_min');
  const lastHits = getTotal(totalsMap, 'last_hits');
  const denies = getTotal(totalsMap, 'denies');
  const heroDamage = getTotal(totalsMap, 'hero_damage');
  const towerDamage = getTotal(totalsMap, 'tower_damage');
  const heroHealing = getTotal(totalsMap, 'hero_healing');
  const observerWards = getTotal(totalsMap, 'purchase_ward_observer');
  const sentryWards = getTotal(totalsMap, 'purchase_ward_sentry');
  const tpScrolls = getTotal(totalsMap, 'purchase_tpscroll');
  const rapiers = getTotal(totalsMap, 'purchase_rapier');
  const courierKills = getTotal(totalsMap, 'courier_kills');
  const pings = getTotal(totalsMap, 'pings');
  const stuns = getTotal(totalsMap, 'stuns');

  const radiantBucket = counts.is_radiant?.['1'] ?? { games: 0, win: 0 };
  const direBucket = counts.is_radiant?.['0'] ?? { games: 0, win: 0 };

  // Preferred lane role & full lane breakdown (keys 1..4)
  // Require a reliable parsed sample so 1-2 parsed Turbo matches don't crown a misleading lane
  let preferredLane: LaneBreakdownEntry | null = null;
  let laneBreakdown: LaneBreakdownEntry[] = [];
  let parsedLaneGames = 0;
  if (counts.lane_role) {
    const laneEntries = Object.entries(counts.lane_role)
      .filter(([key, bucket]) => LANE_ROLE_LABELS[key] && bucket.games > 0)
      .sort((a, b) => b[1].games - a[1].games);
    parsedLaneGames = laneEntries.reduce((acc, [, b]) => acc + b.games, 0);
    const hasReliableLaneSample =
      parsedLaneGames >= 5 &&
      (safeDiv(parsedLaneGames, Math.max(1, totalGames)) >= 0.1 ||
        parsedLaneGames >= 20);
    if (hasReliableLaneSample) {
      laneBreakdown = laneEntries.map(([key, bucket]) => ({
        label: LANE_ROLE_LABELS[key],
        games: bucket.games,
        sharePct: safeDiv(bucket.games * 100, parsedLaneGames),
        winrate: safeDiv(bucket.win * 100, bucket.games),
      }));
      preferredLane = laneBreakdown[0];
    }
  }

  // Hero-pool role breakdown across ALL played matches
  const roleAgg = new Map<string, { games: number; win: number }>();
  let totalHeroGames = 0;
  for (const h of heroes) {
    if (h.games <= 0) continue;
    totalHeroGames += h.games;
    const roles = heroMap[h.hero_id]?.roles ?? [];
    for (const role of roles) {
      const cur = roleAgg.get(role) ?? { games: 0, win: 0 };
      cur.games += h.games;
      cur.win += h.win;
      roleAgg.set(role, cur);
    }
  }
  const CORE_ROLE_TIEBREAK: Record<string, number> = {
    Support: 2,
    Carry: 2,
    Initiator: 1,
    Durable: 1,
  };
  const roleBreakdown: RoleBreakdownEntry[] = Array.from(roleAgg.entries())
    .sort((a, b) => {
      if (b[1].games !== a[1].games) return b[1].games - a[1].games;
      return (CORE_ROLE_TIEBREAK[b[0]] ?? 0) - (CORE_ROLE_TIEBREAK[a[0]] ?? 0);
    })
    .slice(0, 4)
    .map(([role, stats]) => ({
      role,
      games: stats.games,
      sharePct: Math.min(100, safeDiv(stats.games * 100, totalHeroGames)),
      winrate: safeDiv(stats.win * 100, stats.games),
    }));

  const toHeroHighlight = (h: OpenDotaPlayerHero): HeroHighlight => {
    const meta = heroMap[h.hero_id];
    const imgUrl = heroImageUrl(meta?.img);
    const imgProxyPath = heroImageProxyPath(meta?.img);
    return {
      heroId: h.hero_id,
      name: meta?.localized_name ?? `Hero #${h.hero_id}`,
      imgUrl,
      imgProxyPath,
      fullBodyUrl: heroFullBodyUrl(meta?.name) || imgUrl,
      fullBodyProxyPath: heroFullBodyProxyPath(meta?.name) || imgProxyPath,
      iconUrl: heroImageUrl(meta?.icon),
      primaryAttr: meta?.primary_attr ?? 'all',
      roles: meta?.roles ?? [],
      games: h.games,
      win: h.win,
      winrate: safeDiv(h.win * 100, h.games),
    };
  };

  // Top 5 heroes
  const playedHeroes = [...heroes]
    .filter((h) => h.games > 0)
    .sort((a, b) => b.games - a.games);

  const topHeroes = playedHeroes.slice(0, 5).map(toHeroHighlight);
  const signatureHero = topHeroes[0] ?? null;

  const pickMinSamplePool = <T,>(
    items: T[],
    getCount: (item: T) => number,
    thresholds: number[],
  ): T[] => {
    for (const minCount of thresholds) {
      const pool = items.filter((item) => getCount(item) >= minCount);
      if (pool.length >= 5) return pool;
    }
    return items.filter((item) => getCount(item) >= 1);
  };

  // Lowest win-rate heroes played
  const playedWithLosses = heroes.filter(
    (h) => h.games > 0 && h.games - h.win > 0,
  );
  const lostHeroesPool = pickMinSamplePool(
    playedWithLosses,
    (h) => h.games,
    [5, 3, 2, 1],
  );
  const mostLostHeroes: HeroLossHighlight[] = [...lostHeroesPool]
    .sort((a, b) => {
      const wrA = safeDiv(a.win, a.games);
      const wrB = safeDiv(b.win, b.games);
      if (wrA !== wrB) return wrA - wrB;
      return b.games - a.games;
    })
    .slice(0, 5)
    .map((h) => ({
      ...toHeroHighlight(h),
      losses: Math.max(0, h.games - h.win),
    }));

  // Nemesis hero (lowest winrate when facing against them)
  let nemesisPool = heroes.filter((h) => h.against_games >= 10);
  if (nemesisPool.length === 0) {
    nemesisPool = heroes.filter((h) => h.against_games >= 3);
  }
  nemesisPool.sort((a, b) => {
    const wrA = safeDiv(a.against_win, a.against_games);
    const wrB = safeDiv(b.against_win, b.against_games);
    if (wrA !== wrB) return wrA - wrB;
    return b.against_games - a.against_games;
  });
  const worstAgainst = nemesisPool[0];
  const nemesisHero = worstAgainst
    ? {
        heroId: worstAgainst.hero_id,
        name: heroMap[worstAgainst.hero_id]?.localized_name ?? `Hero #${worstAgainst.hero_id}`,
        imgUrl: heroImageUrl(heroMap[worstAgainst.hero_id]?.img),
        againstGames: worstAgainst.against_games,
        againstWin: worstAgainst.against_win,
        winrate: safeDiv(worstAgainst.against_win * 100, worstAgainst.against_games),
      }
    : null;

  // Top 5 enemy heroes with lowest winrate against
  const againstWithLosses = heroes.filter(
    (h) => h.against_games > 0 && h.against_games - h.against_win > 0,
  );
  const againstPool = pickMinSamplePool(
    againstWithLosses,
    (h) => h.against_games,
    [10, 5, 3, 1],
  );

  const topNemesisHeroes: NemesisLossHighlight[] = [...againstPool]
    .sort((a, b) => {
      const wrA = safeDiv(a.against_win, a.against_games);
      const wrB = safeDiv(b.against_win, b.against_games);
      if (wrA !== wrB) return wrA - wrB;
      return b.against_games - a.against_games;
    })
    .slice(0, 5)
    .map((h) => ({
      heroId: h.hero_id,
      name: heroMap[h.hero_id]?.localized_name ?? `Hero #${h.hero_id}`,
      imgUrl: heroImageUrl(heroMap[h.hero_id]?.img),
      againstGames: h.against_games,
      againstWin: h.against_win,
      againstLosses: Math.max(0, h.against_games - h.against_win),
      winrate: safeDiv(h.against_win * 100, h.against_games),
    }));

  // Top 6 non-consumable items bought across matches in range
  const itemCounts = new Map<number, { games: number; win: number }>();
  for (const match of matchItems) {
    const isWin = (match.player_slot < 128) === Boolean(match.radiant_win);
    const uniqueIds = new Set<number>();
    const slots = [
      match.item_0,
      match.item_1,
      match.item_2,
      match.item_3,
      match.item_4,
      match.item_5,
    ];
    for (const id of slots) {
      if (id && id > 0) uniqueIds.add(id);
    }
    for (const id of uniqueIds) {
      if (isConsumableOrIgnoredItem(itemMap[id])) continue;
      const cur = itemCounts.get(id) ?? { games: 0, win: 0 };
      cur.games += 1;
      if (isWin) cur.win += 1;
      itemCounts.set(id, cur);
    }
  }

  const topItems: ItemHighlight[] = Array.from(itemCounts.entries())
    .sort((a, b) => {
      if (b[1].games !== a[1].games) return b[1].games - a[1].games;
      return safeDiv(b[1].win, b[1].games) - safeDiv(a[1].win, a[1].games);
    })
    .slice(0, 6)
    .map(([id, stats]) => {
      const meta = itemMap[id];
      return {
        itemId: id,
        key: meta?.key ?? String(id),
        name: meta?.dname ?? `Item #${id}`,
        imgUrl: heroImageUrl(meta?.img),
        imgProxyPath: heroImageProxyPath(meta?.img),
        cost: meta?.cost ?? 0,
        games: stats.games,
        win: stats.win,
        winrate: safeDiv(stats.win * 100, stats.games),
      };
    });

  // Match Records & Streaks across matches in range
  const chronoMatches = [...matchItems].sort(
    (a, b) => (a.start_time || 0) - (b.start_time || 0),
  );
  let maxWinStreak = 0;
  let maxLoseStreak = 0;
  let curWin = 0;
  let curLose = 0;

  let bestKillsRow: OpenDotaMatchItemsRow | null = null;
  let bestDeathsRow: OpenDotaMatchItemsRow | null = null;
  let bestDurationRow: OpenDotaMatchItemsRow | null = null;
  let tripleKills = 0;
  let ultraKills = 0;
  let rampages = 0;
  let parsedMultiKillMatches = 0;

  for (const m of chronoMatches) {
    const isWin = (m.player_slot < 128) === Boolean(m.radiant_win);
    if (isWin) {
      curWin += 1;
      curLose = 0;
      if (curWin > maxWinStreak) maxWinStreak = curWin;
    } else {
      curLose += 1;
      curWin = 0;
      if (curLose > maxLoseStreak) maxLoseStreak = curLose;
    }

    if (m.multi_kills && typeof m.multi_kills === 'object') {
      parsedMultiKillMatches += 1;
      for (const [kStr, cnt] of Object.entries(m.multi_kills)) {
        const tier = Number(kStr);
        const count = Number(cnt) || 0;
        if (count <= 0) continue;
        if (tier === 3) tripleKills += count;
        else if (tier === 4) ultraKills += count;
        else if (tier >= 5) rampages += count;
      }
    }

    const mk = m.kills ?? -1;
    const md = m.deaths ?? -1;
    const mdur = m.duration ?? -1;

    if (
      mk >= 0 &&
      (!bestKillsRow ||
        mk > (bestKillsRow.kills ?? -1) ||
        (mk === (bestKillsRow.kills ?? -1) &&
          (m.assists ?? 0) > (bestKillsRow.assists ?? 0)))
    ) {
      bestKillsRow = m;
    }

    if (
      md >= 0 &&
      (!bestDeathsRow ||
        md > (bestDeathsRow.deaths ?? -1) ||
        (md === (bestDeathsRow.deaths ?? -1) &&
          (m.duration ?? 0) > (bestDeathsRow.duration ?? 0)))
    ) {
      bestDeathsRow = m;
    }

    if (mdur > 0 && (!bestDurationRow || mdur > (bestDurationRow.duration ?? 0))) {
      bestDurationRow = m;
    }
  }

  const toRecordHighlight = (
    row: OpenDotaMatchItemsRow | null,
  ): MatchRecordHighlight | null => {
    if (!row) return null;
    const heroId = row.hero_id ?? 0;
    const meta = heroMap[heroId];
    return {
      matchId: row.match_id,
      heroName: meta?.localized_name ?? (heroId > 0 ? `Hero #${heroId}` : 'Unknown Hero'),
      heroImgUrl: heroImageUrl(meta?.img),
      kills: row.kills ?? 0,
      deaths: row.deaths ?? 0,
      assists: row.assists ?? 0,
      durationSec: row.duration ?? 0,
      isWin: (row.player_slot < 128) === Boolean(row.radiant_win),
      startTime: row.start_time,
    };
  };

  const records = {
    maxWinStreak,
    maxLoseStreak,
    firstBloods,
    firstBloodSampledMatches,
    tripleKills,
    ultraKills,
    rampages,
    parsedMultiKillMatches,
    mostKillsMatch: toRecordHighlight(bestKillsRow),
    mostDeathsMatch: toRecordHighlight(bestDeathsRow),
    longestMatch: toRecordHighlight(bestDurationRow),
  };

  // Top duo peer strictly from the scoped date-range peers response
  const sortedPeers = [...peers]
    .filter((p) => p.with_games >= 1 && p.account_id !== accountId)
    .sort((a, b) => {
      if (b.with_games !== a.with_games) return b.with_games - a.with_games;
      return b.with_win - a.with_win;
    });
  const multiGamePeers = sortedPeers.filter((p) => p.with_games >= 2);
  const bestPeer = multiGamePeers[0] ?? sortedPeers[0];
  const topPeer = bestPeer
    ? {
        accountId: bestPeer.account_id,
        name: bestPeer.personaname || bestPeer.name || `Player ${bestPeer.account_id}`,
        avatarUrl: sanitizeHttpsUrl(bestPeer.avatarfull || bestPeer.avatar),
        withGames: bestPeer.with_games,
        withWin: bestPeer.with_win,
        withWinrate: safeDiv(bestPeer.with_win * 100, bestPeer.with_games),
      }
    : null;

  // Recent 15 matches
  const recentForm: RecentMatchSummary[] = recentMatches.slice(0, 15).map((m) => {
    const isRadiant = m.player_slot < 128;
    const isWin = isRadiant === Boolean(m.radiant_win);
    const meta = heroMap[m.hero_id];
    const kdaRatio = (m.kills + m.assists) / Math.max(1, m.deaths);
    return {
      matchId: m.match_id,
      heroName: meta?.localized_name ?? `Hero #${m.hero_id}`,
      heroImgUrl: heroImageUrl(meta?.img),
      isWin,
      kills: m.kills,
      deaths: m.deaths,
      assists: m.assists,
      kdaRatio,
      gpm: m.gold_per_min,
      xpm: m.xp_per_min,
      durationSec: m.duration,
      startTime: m.start_time,
    };
  });

  const bestRecentMatch =
    recentForm.length > 0
      ? [...recentForm].sort((a, b) => b.kdaRatio - a.kdaRatio)[0]
      : null;

  const profile = player.profile;
  const personaName = profile?.personaname || profile?.name || `Player ${accountId}`;
  const proName = profile?.name && profile.name !== personaName ? profile.name : null;
  const displayName = profile?.name || personaName;

  const archetype = deriveArchetype({
    avgKills: kills.avg,
    avgDeaths: deaths.avg,
    avgAssists: assists.avg,
    avgGpm: gpm.avg,
    avgHeroDamage: heroDamage.avg,
    avgTowerDamage: towerDamage.avg,
    avgObserverWards: observerWards.avg,
    avgPings: pings.avg,
    winrate,
  });

  // Top 3 Chat Wheel (from sampled parsed matches, falling back to OpenDota all-chat word cloud)
  let topChatWheel: TopChatWheelEntry[] = Object.entries(chatWheelCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key, count]) => ({
      key,
      label: formatChatWheelLabel(key, chatWheelConstants, heroMap),
      count,
    }));

  let chatWheelSource: 'chatwheel' | 'wordcloud' | 'none' =
    topChatWheel.length > 0 ? 'chatwheel' : 'none';

  if (topChatWheel.length === 0 && wordCloud?.my_word_counts) {
    const wordEntries = Object.entries(wordCloud.my_word_counts)
      .filter(
        ([word, count]) =>
          count > 0 &&
          word.trim().length >= 2 &&
          /[\p{L}\p{N}]/u.test(word),
      )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    if (wordEntries.length > 0) {
      topChatWheel = wordEntries.map(([word, count]) => ({
        key: word,
        label: `"${word}"`,
        count,
      }));
      chatWheelSource = 'wordcloud';
    }
  }

  return {
    accountId,
    timeframe,
    timeframeLabel: getTimeframeLabel(timeframe),
    player: {
      displayName,
      personaName,
      proName,
      avatarUrl: sanitizeHttpsUrl(
        profile?.avatarfull || profile?.avatarmedium || profile?.avatar,
      ),
      profileUrl: sanitizeHttpsUrl(profile?.profileurl),
      countryCode: profile?.loccountrycode || null,
      rankLabel: formatRankTier(player.rank_tier, player.leaderboard_rank),
      hasPlus: Boolean(profile?.plus),
    },
    overview: {
      wins,
      losses,
      totalGames,
      winrate,
      totalSeconds: duration.sum,
      totalHours,
      totalDays,
      avgDurationSec,
      funTimeComparison: buildFunTimeComparison(totalHours),
    },
    factionSplit: {
      radiantGames: radiantBucket.games,
      radiantWinrate: safeDiv(radiantBucket.win * 100, radiantBucket.games),
      direGames: direBucket.games,
      direWinrate: safeDiv(direBucket.win * 100, direBucket.games),
    },
    preferredLane,
    laneBreakdown,
    parsedLaneGames,
    roleBreakdown,
    topHeroes,
    mostLostHeroes,
    topItems,
    itemsSampledMatches: matchItems.length,
    signatureHero,
    nemesisHero,
    topNemesisHeroes,
    combat: {
      totalKills: kills.sum,
      totalDeaths: deaths.sum,
      totalAssists: assists.sum,
      avgKills: kills.avg,
      avgDeaths: deaths.avg,
      avgAssists: assists.avg,
      avgKda: kda.avg || safeDiv(kills.sum + assists.sum, Math.max(1, deaths.sum)),
      avgGpm: gpm.avg,
      avgXpm: xpm.avg,
      totalHeroDamage: heroDamage.sum,
      totalTowerDamage: towerDamage.sum,
      totalHeroHealing: heroHealing.sum,
      totalLastHits: lastHits.sum,
      totalDenies: denies.sum,
    },
    trivia: {
      observerWards: observerWards.sum,
      sentryWards: sentryWards.sum,
      totalWards: observerWards.sum + sentryWards.sum,
      denies: denies.sum,
      dewards,
      dewardsSampledMatches,
      tpScrolls: tpScrolls.sum,
      rapiers: rapiers.sum,
      courierKills: courierKills.sum,
      pings: pings.sum,
      stunsSeconds: stuns.sum,
      topChatWheel,
      chatWheelSource,
    },
    archetype,
    topPeer,
    recentForm,
    bestRecentMatch,
    records,
  };
}

export function buildShareText(report: WrappedReport): string {
  const heroLine = report.signatureHero
    ? `Signature Hero: ${report.signatureHero.name} (${report.signatureHero.games} games, ${report.signatureHero.winrate.toFixed(1)}% WR)`
    : 'Signature Hero: N/A';
  const duoLine = report.topPeer
    ? `Ride or Die: ${report.topPeer.name} (${report.topPeer.withGames} games together, ${report.topPeer.withWinrate.toFixed(1)}% WR)`
    : '';
  return [
    `DOTA 2 WRAPPED — ${report.player.displayName} (${report.timeframeLabel})`,
    `Rank: ${report.player.rankLabel} | Archetype: ${report.archetype.title}`,
    `Record: ${report.overview.wins}W - ${report.overview.losses}L (${report.overview.winrate.toFixed(1)}% WR) across ${report.overview.totalHours.toLocaleString('en-US')}h`,
    heroLine,
    `Avg KDA: ${report.combat.avgKills.toFixed(1)}/${report.combat.avgDeaths.toFixed(1)}/${report.combat.avgAssists.toFixed(1)} | ${Math.round(report.combat.avgGpm)} GPM`,
    duoLine,
    `OpenDota ID: ${report.accountId}`,
  ]
    .filter(Boolean)
    .join('\n');
}
