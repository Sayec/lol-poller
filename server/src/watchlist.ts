import fs from 'fs';
import path from 'path';
import { PlayerData, WatchlistData } from './types.js';

const DATA_DIR = path.join(import.meta.dirname, '..', 'data');
const WATCHLIST_FILE = path.join(DATA_DIR, 'watchlist.json');

function ensureDataDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

function loadWatchlist(): WatchlistData {
    ensureDataDir();
    if (!fs.existsSync(WATCHLIST_FILE)) {
        return { players: [] };
    }
    const raw = fs.readFileSync(WATCHLIST_FILE, 'utf-8');
    return JSON.parse(raw);
}

function saveWatchlist(data: WatchlistData): void {
    ensureDataDir();
    fs.writeFileSync(WATCHLIST_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function getAll(): PlayerData[] {
    return loadWatchlist().players;
}

export function addPlayer(player: PlayerData): PlayerData[] {
    const data = loadWatchlist();
    const exists = data.players.some((p) => p.puuid === player.puuid);
    if (exists) {
        // Update existing player data
        data.players = data.players.map((p) =>
            p.puuid === player.puuid ? player : p
        );
    } else {
        data.players.push(player);
    }
    saveWatchlist(data);
    return data.players;
}

export function removePlayer(puuid: string): PlayerData[] {
    const data = loadWatchlist();
    data.players = data.players.filter((p) => p.puuid !== puuid);
    saveWatchlist(data);
    return data.players;
}

export function updatePlayer(puuid: string, updatedData: Partial<PlayerData>): PlayerData[] {
    const data = loadWatchlist();
    data.players = data.players.map((p) =>
        p.puuid === puuid ? { ...p, ...updatedData } : p
    );
    saveWatchlist(data);
    return data.players;
}
