import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getFullPlayerData, getPlayerMatchHistory, latestDDragonVersion } from './riotApi.js';
import * as watchlist from './watchlist.js';
import { startPolling } from './poller.js';
import { PLATFORMS } from './types.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// --- Routes ---

// Get current Data Dragon (CDN) version
app.get('/api/ddragon-version', (_req, res) => {
    res.json(latestDDragonVersion);
});

// Get available platforms/regions
app.get('/api/platforms', (_req, res) => {
    const platforms = Object.entries(PLATFORMS).map(([key, val]) => ({
        key,
        label: val.label,
    }));
    res.json(platforms);
});

// Search for a player
app.get('/api/search', async (req, res) => {
    const { name, tag, platform } = req.query;

    if (!name || !tag || !platform) {
        res.status(400).json({ error: 'Missing required query parameters: name, tag, platform' });
        return;
    }

    try {
        const playerData = await getFullPlayerData(
            name as string,
            tag as string,
            platform as string
        );
        res.json(playerData);
    } catch (err: any) {
        console.error(`[Search] Error: ${err.message}`);
        res.status(err.message.includes('404') ? 404 : 500).json({ error: err.message });
    }
});

// Get watchlist
app.get('/api/watchlist', (_req, res) => {
    res.json(watchlist.getAll());
});

// Add player to watchlist
app.post('/api/watchlist', (req, res) => {
    const player = req.body;
    if (!player || !player.puuid) {
        res.status(400).json({ error: 'Invalid player data' });
        return;
    }

    const updated = watchlist.addPlayer(player);
    res.json(updated);
});

// Remove player from watchlist
app.delete('/api/watchlist/:puuid', (req, res) => {
    const { puuid } = req.params;
    const updated = watchlist.removePlayer(puuid);
    res.json(updated);
});

// Get LP history (daily snapshots) for a watchlist player
app.get('/api/lp-history/:puuid', (req, res) => {
    const { puuid } = req.params;
    const players = watchlist.getAll();
    const player = players.find((p) => p.puuid === puuid);
    res.json(player?.dailySnapshots || []);
});

// Get player match history
app.get('/api/matches/:platform/:puuid', async (req, res) => {
    const { platform, puuid } = req.params;

    // Parse count from query parameter, default to 5, max 10
    let count = 5;
    if (req.query.count) {
        const parsed = parseInt(req.query.count as string, 10);
        if (!isNaN(parsed) && parsed > 0) {
            count = Math.min(parsed, 10); // cap at 10 to avoid excessive API usage
        }
    }

    try {
        const matches = await getPlayerMatchHistory(puuid, platform, count);
        res.json(matches);
    } catch (err: any) {
        console.error(`[Matches] Error fetching history for ${puuid}: ${err.message}`);
        res.status(err.message.includes('404') ? 404 : 500).json({ error: err.message });
    }
});

// --- Start ---
app.listen(PORT, () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
    startPolling();
});
