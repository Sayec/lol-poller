export interface RiotAccount {
    puuid: string;
    gameName: string;
    tagLine: string;
}

export interface Summoner {
    id: string;
    accountId: string;
    puuid: string;
    profileIconId: number;
    summonerLevel: number;
}

export interface RankedEntry {
    queueType: string;
    tier: string;
    rank: string;
    leaguePoints: number;
    wins: number;
    losses: number;
    leagueId: string;
}

// Snapshot of a player's ranked state, stored once per day per queue
export interface DailySnapshot {
    date: string; // YYYY-MM-DD
    queueType: string;
    tier: string;
    rank: string;
    leaguePoints: number;
    wins: number;
    losses: number;
}

export interface PlayerData {
    puuid: string;
    gameName: string;
    tagLine: string;
    platform: string;
    region: string;
    profileIconId: number;
    summonerLevel: number;
    ranked: RankedEntry[];
    dailySnapshots?: DailySnapshot[];
    inGame?: boolean;
    inGameChampionId?: number;
    inGameChampionName?: string;
    inGameStartTime?: number;
    lastUpdated: string;
}

export interface WatchlistData {
    players: PlayerData[];
}

// Platform routing values for Riot API
export const PLATFORMS: Record<string, { platform: string; region: string; label: string }> = {
    br1: { platform: 'br1', region: 'americas', label: 'Brazil' },
    eun1: { platform: 'eun1', region: 'europe', label: 'EU Nordic & East' },
    euw1: { platform: 'euw1', region: 'europe', label: 'EU West' },
    jp1: { platform: 'jp1', region: 'asia', label: 'Japan' },
    kr: { platform: 'kr', region: 'asia', label: 'Korea' },
    la1: { platform: 'la1', region: 'americas', label: 'Latin America North' },
    la2: { platform: 'la2', region: 'americas', label: 'Latin America South' },
    me1: { platform: 'me1', region: 'europe', label: 'Middle East' },
    na1: { platform: 'na1', region: 'americas', label: 'North America' },
    oc1: { platform: 'oc1', region: 'sea', label: 'Oceania' },
    ph2: { platform: 'ph2', region: 'sea', label: 'Philippines' },
    ru: { platform: 'ru', region: 'europe', label: 'Russia' },
    sg2: { platform: 'sg2', region: 'sea', label: 'Singapore' },
    th2: { platform: 'th2', region: 'sea', label: 'Thailand' },
    tr1: { platform: 'tr1', region: 'europe', label: 'Turkey' },
    tw2: { platform: 'tw2', region: 'sea', label: 'Taiwan' },
    vn2: { platform: 'vn2', region: 'sea', label: 'Vietnam' },
};
