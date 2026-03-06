// Używamy localhost podczas pisania kodu, a lokalnego "/api" na Vercelu (Vercel zarządza proxy)
const API_BASE = import.meta.env.DEV
    ? 'http://localhost:3001/api'
    : '/api';

export interface RankedEntry {
    queueType: string;
    tier: string;
    rank: string;
    leaguePoints: number;
    wins: number;
    losses: number;
}

export interface DailySnapshot {
    date: string;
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

export interface PlatformOption {
    key: string;
    label: string;
}

export async function getPlatforms(): Promise<PlatformOption[]> {
    const res = await fetch(`${API_BASE}/platforms`);
    if (!res.ok) throw new Error('Failed to fetch platforms');
    return res.json();
}

export async function fetchDDragonVersion(): Promise<string> {
    const res = await fetch(`${API_BASE}/ddragon-version`);
    if (!res.ok) return '15.1.1';
    return res.json();
}

export async function searchPlayer(
    name: string,
    tag: string,
    platform: string
): Promise<PlayerData> {
    const res = await fetch(
        `${API_BASE}/search?name=${encodeURIComponent(name)}&tag=${encodeURIComponent(tag)}&platform=${encodeURIComponent(platform)}`
    );
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Search failed');
    }
    return res.json();
}

export async function getWatchlist(): Promise<PlayerData[]> {
    const res = await fetch(`${API_BASE}/watchlist`);
    if (!res.ok) throw new Error('Failed to fetch watchlist');
    return res.json();
}

export async function addToWatchlist(player: PlayerData): Promise<PlayerData[]> {
    const res = await fetch(`${API_BASE}/watchlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(player),
    });
    if (!res.ok) throw new Error('Failed to add to watchlist');
    return res.json();
}

export async function removeFromWatchlist(puuid: string): Promise<PlayerData[]> {
    const res = await fetch(`${API_BASE}/watchlist/${puuid}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to remove from watchlist');
    return res.json();
}

export interface MatchData {
    matchId: string;
    championId: number;
    championName: string;
    kills: number;
    deaths: number;
    assists: number;
    win: boolean;
    gameCreation: number;
    gameDuration: number;
    gameMode: string;
}

export async function getPlayerMatches(platform: string, puuid: string, count: number = 5): Promise<MatchData[]> {
    const res = await fetch(`${API_BASE}/matches/${encodeURIComponent(platform)}/${encodeURIComponent(puuid)}?count=${count}`);
    if (!res.ok) {
        let errorMsg = 'Failed to fetch match history';
        try {
            const errData = await res.json();
            if (errData.error) errorMsg = errData.error;
        } catch (e) { }
        throw new Error(errorMsg);
    }
    return res.json();
}

export async function getLpHistory(puuid: string): Promise<DailySnapshot[]> {
    const res = await fetch(`${API_BASE}/lp-history/${encodeURIComponent(puuid)}`);
    if (!res.ok) throw new Error('Failed to fetch LP history');
    return res.json();
}
