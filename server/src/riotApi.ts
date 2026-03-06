import { RiotAccount, Summoner, RankedEntry, PlayerData, PLATFORMS } from './types.js';

const API_KEY = process.env.RIOT_API_KEY!;

// Champion ID to name mapping — loaded from Data Dragon on startup
let championMap: Record<number, string> = {};
export let latestDDragonVersion = '15.1.1'; // updated on startup

async function loadChampionMap(): Promise<void> {
    try {
        const versionsRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
        const versions: string[] = await versionsRes.json();
        latestDDragonVersion = versions[0];

        const champRes = await fetch(
            `https://ddragon.leagueoflegends.com/cdn/${latestDDragonVersion}/data/en_US/champion.json`
        );
        const champData = await champRes.json();

        for (const champ of Object.values(champData.data) as any[]) {
            championMap[Number(champ.key)] = champ.id;
        }
        console.log(`[RiotAPI] Loaded ${Object.keys(championMap).length} champions (patch ${latestDDragonVersion})`);
    } catch (err) {
        console.error('[RiotAPI] Failed to load champion map:', err);
    }
}

// Load on module init
loadChampionMap();

export function getChampionName(championId: number): string {
    return championMap[championId] || `Champion ${championId}`;
}

async function riotFetch(url: string): Promise<any> {
    const res = await fetch(url, {
        headers: { 'X-Riot-Token': API_KEY },
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Riot API error ${res.status}: ${text}`);
    }

    return res.json();
}

export async function getAccountByRiotId(
    gameName: string,
    tagLine: string,
    region: string
): Promise<RiotAccount> {
    const url = `https://${region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
    return riotFetch(url);
}

export async function getSummonerByPuuid(
    puuid: string,
    platform: string
): Promise<Summoner> {
    const url = `https://${platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${puuid}`;
    return riotFetch(url);
}

export async function getRankedEntries(
    puuid: string,
    platform: string
): Promise<RankedEntry[]> {
    const url = `https://${platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${puuid}`;
    return riotFetch(url);
}

export async function getFullPlayerData(
    gameName: string,
    tagLine: string,
    platformKey: string
): Promise<PlayerData> {
    const platformInfo = PLATFORMS[platformKey];
    if (!platformInfo) {
        throw new Error(`Unknown platform: ${platformKey}`);
    }

    const { platform, region } = platformInfo;

    const account = await getAccountByRiotId(gameName, tagLine, region);
    const summoner = await getSummonerByPuuid(account.puuid, platform);
    const ranked = await getRankedEntries(account.puuid, platform);

    return {
        puuid: account.puuid,
        gameName: account.gameName,
        tagLine: account.tagLine,
        platform: platformKey,
        region,
        profileIconId: summoner.profileIconId,
        summonerLevel: summoner.summonerLevel,
        ranked,
        lastUpdated: new Date().toISOString(),
    };
}

export async function refreshPlayerData(player: PlayerData): Promise<PlayerData> {
    return getFullPlayerData(player.gameName, player.tagLine, player.platform);
}

export interface SpectatorResult {
    inGame: boolean;
    championId?: number;
    championName?: string;
    gameStartTime?: number;
}

/**
 * Check if player is currently in a game using Spectator V5 API.
 * Returns game info including champion if in game.
 */
export async function checkPlayerGameStatus(puuid: string, platformKey: string): Promise<SpectatorResult> {
    const platformInfo = PLATFORMS[platformKey];
    if (!platformInfo) return { inGame: false };

    const url = `https://${platformInfo.platform}.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${puuid}`;
    try {
        const res = await fetch(url, {
            headers: { 'X-Riot-Token': API_KEY },
        });

        if (res.status === 404) return { inGame: false };

        if (res.ok) {
            const data = await res.json();
            // Find the player in participants
            const participant = data.participants?.find(
                (p: any) => p.puuid === puuid
            );

            const championId = participant?.championId;
            const championName = championId ? getChampionName(championId) : undefined;
            const startTime = data.gameStartTime || Date.now(); // default to now if API omits it

            return {
                inGame: true,
                championId,
                championName,
                gameStartTime: startTime,
            };
        }

        return { inGame: false };
    } catch {
        return { inGame: false };
    }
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

export async function getMatchIds(puuid: string, region: string, count: number = 5): Promise<string[]> {
    const url = `https://${region}.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=${count}`;
    return riotFetch(url);
}

export async function getMatchDetails(matchId: string, region: string): Promise<any> {
    const url = `https://${region}.api.riotgames.com/lol/match/v5/matches/${matchId}`;
    return riotFetch(url);
}

// In-memory cache for match history
// Key: puuid, Value: { data: MatchData[] }
const matchHistoryCache = new Map<string, { data: MatchData[] }>();

export async function getPlayerMatchHistory(puuid: string, platformKey: string, count: number = 5, forceRefresh: boolean = false): Promise<MatchData[]> {
    const platformInfo = PLATFORMS[platformKey];
    if (!platformInfo) {
        throw new Error(`Unknown platform: ${platformKey}`);
    }

    // Check cache if not forcing refresh
    if (!forceRefresh) {
        const cached = matchHistoryCache.get(puuid);
        if (cached) {
            console.log(`[RiotAPI] Returning persistent cached match history for ${puuid}`);
            if (cached.data.length >= count) {
                return cached.data.slice(0, count);
            }
        }
    }

    const region = platformInfo.region;

    // 1. Get match IDs
    const matchIds = await getMatchIds(puuid, region, count);

    // 2. Get details for each match concurrently
    // Note: This makes `count` concurrent requests.
    const matchPromises = matchIds.map(id => getMatchDetails(id, region).catch(err => {
        console.error(`Failed to fetch match ${id}:`, err);
        return null; // Return null if a single match fails so others can still load
    }));

    const matchesData = await Promise.all(matchPromises);

    // 3. Transform to simpler format
    const history: MatchData[] = [];

    for (const match of matchesData) {
        if (!match || !match.info || !match.info.participants) continue;

        const participant = match.info.participants.find((p: any) => p.puuid === puuid);
        if (!participant) continue;

        history.push({
            matchId: match.metadata.matchId,
            championId: participant.championId,
            championName: getChampionName(participant.championId),
            kills: participant.kills,
            deaths: participant.deaths,
            assists: participant.assists,
            win: participant.win,
            gameCreation: match.info.gameCreation,
            gameDuration: match.info.gameDuration,
            gameMode: match.info.gameMode,
        });
    }

    // Save to global persistent cache
    matchHistoryCache.set(puuid, {
        data: history
    });

    return history;
}
