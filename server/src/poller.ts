import { getAll, updatePlayer } from './watchlist.js';
import { refreshPlayerData, checkPlayerGameStatus, getPlayerMatchHistory } from './riotApi.js';
import type { PlayerData, DailySnapshot } from './types.js';

// Per-player state tracking
interface PlayerPollState {
    wasInGame: boolean;
    nextPollAt: number;
}

const playerStates = new Map<string, PlayerPollState>();
let pollTimer: ReturnType<typeof setInterval> | null = null;

const IDLE_INTERVAL = 10 * 60_000;    // 10 min when not in game
const INGAME_INTERVAL = 2 * 60_000;   // 2 min when in game
const TICK_INTERVAL = 30_000;          // check every 30s which players need polling

function getTodayDate(): string {
    return new Date().toISOString().slice(0, 10);
}

function getYesterdayDate(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
}

function recordDailySnapshots(player: PlayerData): DailySnapshot[] {
    const today = getTodayDate();
    const yesterday = getYesterdayDate();
    const existing = player.dailySnapshots || [];

    const cleaned = existing.filter((s) => s.date === today || s.date === yesterday);

    for (const entry of player.ranked) {
        const hasToday = cleaned.some(
            (s) => s.date === today && s.queueType === entry.queueType
        );
        if (!hasToday) {
            cleaned.push({
                date: today,
                queueType: entry.queueType,
                tier: entry.tier,
                rank: entry.rank,
                leaguePoints: entry.leaguePoints,
                wins: entry.wins,
                losses: entry.losses,
            });
            console.log(
                `[Poller] 📸 Snapshot: ${player.gameName}#${player.tagLine} (${entry.queueType}): ${entry.tier} ${entry.rank} ${entry.leaguePoints} LP`
            );
        }
    }

    return cleaned;
}

async function pollPlayer(player: PlayerData): Promise<void> {
    const tag = `${player.gameName}#${player.tagLine}`;
    const state = playerStates.get(player.puuid) || { wasInGame: false, nextPollAt: 0 };

    try {
        // Step 1: Check if player is in game (with champion info)
        const gameStatus = await checkPlayerGameStatus(player.puuid, player.platform);

        if (gameStatus.inGame) {
            // Player is in game — save champion info, check again in 2 min
            console.log(`[Poller] 🎮 ${tag} gra jako ${gameStatus.championName || 'unknown'}`);
            state.wasInGame = true;
            state.nextPollAt = Date.now() + INGAME_INTERVAL;
            playerStates.set(player.puuid, state);

            // Update in-game status on the player (without full rank refresh)
            updatePlayer(player.puuid, {
                inGame: true,
                inGameChampionId: gameStatus.championId,
                inGameChampionName: gameStatus.championName,
                inGameStartTime: gameStatus.gameStartTime,
                lastUpdated: new Date().toISOString(),
            });
            return;
        }

        if (state.wasInGame) {
            // Player was in game, now they're not — game just ended!
            console.log(`[Poller] 🏁 ${tag} skończył grę — odświeżam rangę i historię meczów!`);
            state.wasInGame = false;

            // Refresh match history right after game ends
            try {
                await getPlayerMatchHistory(player.puuid, player.platform, 5, true);
                console.log(`[Poller] 📜 Historia meczów zaktualizowana dla ${tag}`);
            } catch (mhErr: any) {
                console.error(`[Poller] Warning: Failed to refresh match history for ${tag}: ${mhErr.message}`);
            }
        }

        // Step 2: Refresh ranked data
        const updated = await refreshPlayerData(player);
        updated.dailySnapshots = recordDailySnapshots({
            ...updated,
            dailySnapshots: player.dailySnapshots,
        });
        // Clear in-game status
        updated.inGame = false;
        updated.inGameChampionId = undefined;
        updated.inGameChampionName = undefined;
        updated.inGameStartTime = undefined;
        updatePlayer(player.puuid, updated);
        console.log(`[Poller] ✓ ${tag} zaktualizowany`);

        state.nextPollAt = Date.now() + IDLE_INTERVAL;
        playerStates.set(player.puuid, state);
    } catch (err: any) {
        console.error(`[Poller] ✗ Błąd dla ${tag}: ${err.message}`);
        if (err.cause) console.error(`[Poller]   Cause:`, err.cause);
        state.nextPollAt = Date.now() + 5 * 60_000;
        playerStates.set(player.puuid, state);
    }
}

async function tick(): Promise<void> {
    const players = getAll();
    const now = Date.now();

    for (const player of players) {
        const state = playerStates.get(player.puuid);

        if (!state || now >= state.nextPollAt) {
            await pollPlayer(player);
            await new Promise((resolve) => setTimeout(resolve, 1500));
        }
    }

    // Clean up states for removed players
    const puuids = new Set(players.map((p) => p.puuid));
    for (const key of playerStates.keys()) {
        if (!puuids.has(key)) playerStates.delete(key);
    }
}

export function startPolling(): void {
    console.log(`[Poller] Smart polling started (idle: ${IDLE_INTERVAL / 1000}s, in-game: ${INGAME_INTERVAL / 1000}s)`);

    setTimeout(async () => {
        await tick();
        pollTimer = setInterval(tick, TICK_INTERVAL);
    }, 5000);
}

export function stopPolling(): void {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
        console.log('[Poller] Stopped');
    }
}
