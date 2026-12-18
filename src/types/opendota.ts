export type TimeframeOption = number;

export const START_YEAR = 2024;

export const AVAILABLE_YEARS: number[] = (() => {
  const currentYear = new Date().getUTCFullYear();
  const years: number[] = [];
  for (let year = currentYear; year >= START_YEAR; year -= 1) {
    years.push(year);
  }
  return years;
})();

export interface OpenDotaPlayerResponse {
  profile?: {
    account_id: number;
    personaname?: string | null;
    name?: string | null;
    plus?: boolean;
    steamid?: string;
    avatar?: string | null;
    avatarmedium?: string | null;
    avatarfull?: string | null;
    profileurl?: string | null;
    loccountrycode?: string | null;
    fh_unavailable?: boolean | null;
  };
  rank_tier?: number | null;
  leaderboard_rank?: number | null;
}

export interface OpenDotaWinLoss {
  win: number;
  lose: number;
}

export interface OpenDotaTotalEntry {
  field: string;
  n: number;
  sum: number;
}

export interface OpenDotaPlayerHero {
  hero_id: number;
  last_played: number;
  games: number;
  win: number;
  with_games: number;
  with_win: number;
  against_games: number;
  against_win: number;
}

export interface OpenDotaCountBucket {
  games: number;
  win: number;
}

export interface OpenDotaCounts {
  leaver_status?: Record<string, OpenDotaCountBucket>;
  game_mode?: Record<string, OpenDotaCountBucket>;
  lobby_type?: Record<string, OpenDotaCountBucket>;
  lane_role?: Record<string, OpenDotaCountBucket>;
  region?: Record<string, OpenDotaCountBucket>;
  patch?: Record<string, OpenDotaCountBucket>;
  is_radiant?: Record<string, OpenDotaCountBucket>;
}

export interface OpenDotaPeer {
  account_id: number;
  last_played: number;
  win: number;
  games: number;
  with_win: number;
  with_games: number;
  against_win: number;
  against_games: number;
  with_gpm_sum?: number;
  with_xpm_sum?: number;
  personaname?: string | null;
  name?: string | null;
  avatar?: string | null;
  avatarfull?: string | null;
}

export interface OpenDotaRecentMatch {
  match_id: number;
  player_slot: number;
  radiant_win: boolean;
  hero_id: number;
  start_time: number;
  duration: number;
  game_mode: number;
  lobby_type: number;
  kills: number;
  deaths: number;
  assists: number;
  xp_per_min: number;
  gold_per_min: number;
  hero_damage?: number;
  tower_damage?: number;
  hero_healing?: number;
  last_hits: number;
  leaver_status?: number;
  party_size?: number | null;
  version?: number | null;
}

export interface OpenDotaPatchConstant {
  id: number;
  name: string;
  date?: string;
}

export interface QueueBreakdownEntry {
  key: string;
  label: string;
  games: number;
  win: number;
  sharePct: number;
  winrate: number;
}

export interface AttributeBreakdownEntry {
  attr: string;
  label: string;
  games: number;
  win: number;
  sharePct: number;
  winrate: number;
}

export interface PatchHighlight {
  id: string;
  name: string;
  games: number;
  win: number;
  winrate: number;
}

export interface RegionHighlight {
  id: string;
  name: string;
  games: number;
  win: number;
  sharePct: number;
  winrate: number;
}

export interface PlayScheduleSummary {
  personaLabel: string;
  peakWindowLabel: string;
  peakWindowPct: number;
  bestDayLabel: string | null;
  bestDayWinrate: number;
  bestDayGames: number;
  busiestMonthLabel: string | null;
  busiestMonthGames: number;
  completionPct: number;
  abandonCount: number;
}

export interface OpenDotaHeroStat {
  id: number;
  name: string;
  localized_name: string;
  primary_attr: 'str' | 'agi' | 'int' | 'all' | string;
  attack_type: string;
  roles: string[];
  img: string;
  icon: string;
}

export interface OpenDotaSearchResult {
  account_id: number;
  avatarfull?: string | null;
  personaname?: string | null;
  last_match_time?: string | null;
  similarity?: number;
}

export interface HeroHighlight {
  heroId: number;
  name: string;
  imgUrl: string;
  imgProxyPath: string;
  fullBodyUrl: string;
  fullBodyProxyPath: string;
  iconUrl: string;
  primaryAttr: string;
  roles: string[];
  games: number;
  win: number;
  winrate: number;
}

export interface NemesisHighlight {
  heroId: number;
  name: string;
  imgUrl: string;
  againstGames: number;
  againstWin: number;
  winrate: number;
}

export interface RecentMatchSummary {
  matchId: number;
  heroName: string;
  heroImgUrl: string;
  isWin: boolean;
  kills: number;
  deaths: number;
  assists: number;
  kdaRatio: number;
  gpm: number;
  xpm: number;
  durationSec: number;
  startTime: number;
}

export interface FactionSplit {
  radiantGames: number;
  radiantWinrate: number;
  direGames: number;
  direWinrate: number;
}

export interface LaneBreakdownEntry {
  label: string;
  games: number;
  sharePct: number;
  winrate: number;
}

export interface RoleBreakdownEntry {
  role: string;
  games: number;
  sharePct: number;
  winrate: number;
}

export interface HeroLossHighlight extends HeroHighlight {
  losses: number;
}

export interface NemesisLossHighlight extends NemesisHighlight {
  againstLosses: number;
}

export interface OpenDotaItemConstant {
  id: number;
  key: string;
  dname?: string;
  qual?: string;
  cost?: number;
  img?: string;
}

export interface OpenDotaMatchItemsRow {
  match_id: number;
  player_slot: number;
  radiant_win: boolean;
  start_time: number;
  hero_id?: number | null;
  kills?: number | null;
  deaths?: number | null;
  assists?: number | null;
  duration?: number | null;
  item_0?: number | null;
  item_1?: number | null;
  item_2?: number | null;
  item_3?: number | null;
  item_4?: number | null;
  item_5?: number | null;
}

export interface MatchRecordHighlight {
  matchId: number;
  heroName: string;
  heroImgUrl: string;
  kills: number;
  deaths: number;
  assists: number;
  durationSec: number;
  isWin: boolean;
  startTime: number;
}

export interface ItemHighlight {
  itemId: number;
  key: string;
  name: string;
  imgUrl: string;
  imgProxyPath: string;
  cost: number;
  games: number;
  win: number;
  winrate: number;
}

export interface WrappedReport {
  accountId: number;
  timeframe: TimeframeOption;
  timeframeLabel: string;
  player: {
    displayName: string;
    personaName: string;
    proName: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    countryCode: string | null;
    rankLabel: string;
    hasPlus: boolean;
  };
  overview: {
    wins: number;
    losses: number;
    totalGames: number;
    winrate: number;
    totalSeconds: number;
    totalHours: number;
    totalDays: number;
    avgDurationSec: number;
    funTimeComparison: string;
  };
  factionSplit: FactionSplit;
  preferredLane: LaneBreakdownEntry | null;
  laneBreakdown: LaneBreakdownEntry[];
  parsedLaneGames: number;
  roleBreakdown: RoleBreakdownEntry[];
  topHeroes: HeroHighlight[];
  mostLostHeroes: HeroLossHighlight[];
  topItems: ItemHighlight[];
  itemsSampledMatches: number;
  signatureHero: HeroHighlight | null;
  nemesisHero: NemesisHighlight | null;
  topNemesisHeroes: NemesisLossHighlight[];
  combat: {
    totalKills: number;
    totalDeaths: number;
    totalAssists: number;
    avgKills: number;
    avgDeaths: number;
    avgAssists: number;
    avgKda: number;
    avgGpm: number;
    avgXpm: number;
    totalHeroDamage: number;
    totalTowerDamage: number;
    totalHeroHealing: number;
    totalLastHits: number;
    totalDenies: number;
  };
  trivia: {
    denies: number;
    queuePrimary: QueueBreakdownEntry | null;
    queueBreakdown: QueueBreakdownEntry[];
    uniqueHeroes: number;
    totalHeroRoster: number;
    top3HeroSharePct: number;
    topAttribute: AttributeBreakdownEntry | null;
    attributeBreakdown: AttributeBreakdownEntry[];
    bestPatch: PatchHighlight | null;
    homeRegion: RegionHighlight | null;
    schedule: PlayScheduleSummary;
  };
  archetype: {
    title: string;
    tagline: string;
    badge: string;
  };
  topPeer: {
    accountId: number;
    name: string;
    avatarUrl: string | null;
    withGames: number;
    withWin: number;
    withWinrate: number;
  } | null;
  recentForm: RecentMatchSummary[];
  bestRecentMatch: RecentMatchSummary | null;
  records: {
    maxWinStreak: number;
    maxLoseStreak: number;
    mostKillsMatch: MatchRecordHighlight | null;
    mostDeathsMatch: MatchRecordHighlight | null;
    longestMatch: MatchRecordHighlight | null;
    fastestWinMatch: MatchRecordHighlight | null;
    bestKdaMatch: (MatchRecordHighlight & { kdaRatio: number }) | null;
    mostAssistsMatch: MatchRecordHighlight | null;
  };
}
