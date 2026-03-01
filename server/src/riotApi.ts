import { RiotAccount, Summoner, RankedEntry, PlayerData, PLATFORMS } from './types.js';

const API_KEY = process.env.RIOT_API_KEY!;

// Champion ID to name mapping — loaded from Data Dragon on startup
let championMap: Record<number, string> = {};

async function loadChampionMap(): Promise<void> {
    try {
        const versionsRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
        const versions: string[] = await versionsRes.json();
        const latestVersion = versions[0];

        const champRes = await fetch(
            `https://ddragon.leagueoflegends.com/cdn/${latestVersion}/data/en_US/champion.json`
        );
        const champData = await champRes.json();

        for (const champ of Object.values(champData.data) as any[]) {
            championMap[Number(champ.key)] = champ.id;
        }
        console.log(`[RiotAPI] Loaded ${Object.keys(championMap).length} champions (patch ${latestVersion})`);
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

            return {
                inGame: true,
                championId,
                championName,
                gameStartTime: data.gameStartTime,
            };
        }

        return { inGame: false };
    } catch {
        return { inGame: false };
    }
}
