import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getFullPlayerData } from './riotApi.js';
import * as watchlist from './watchlist.js';
import { startPolling } from './poller.js';
import { PLATFORMS } from './types.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// --- Routes ---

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

// --- Start ---
app.listen(PORT, () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
    startPolling();
});
