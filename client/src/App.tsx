import { useState, useEffect, useCallback } from 'react';
import SearchBar from './components/SearchBar';
import Watchlist from './components/Watchlist';
import {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  type PlayerData,
} from './api';
import MatchHistoryModal from './components/MatchHistoryModal';
import './App.css';

function App() {
  const [watchlist, setWatchlist] = useState<PlayerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerData | null>(null);

  const fetchWatchlist = useCallback(async () => {
    try {
      const data = await getWatchlist();
      setWatchlist(data);
    } catch (err) {
      console.error('Failed to fetch watchlist:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWatchlist();
    // Auto-refresh watchlist every 30s to pick up poller updates
    const interval = setInterval(fetchWatchlist, 30_000);
    return () => clearInterval(interval);
  }, [fetchWatchlist]);

  const handleWatch = async (player: PlayerData) => {
    try {
      const updated = await addToWatchlist(player);
      setWatchlist(updated);
    } catch (err) {
      console.error('Failed to add to watchlist:', err);
    }
  };

  const handleRemove = async (puuid: string) => {
    try {
      const updated = await removeFromWatchlist(puuid);
      setWatchlist(updated);
    } catch (err) {
      console.error('Failed to remove from watchlist:', err);
    }
  };

  const watchedPuuids = new Set(watchlist.map((p) => p.puuid));

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="logo">
            <div className="logo-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
            <div>
              <h1 className="app-title">LoL Rank Checker</h1>
              <p className="app-subtitle">Sprawdzaj rangi graczy League of Legends</p>
            </div>
          </div>
        </div>
      </header>

      <main className="app-main">
        <SearchBar
          onWatch={handleWatch}
          watchedPuuids={watchedPuuids}
          onPlayerClick={setSelectedPlayer}
        />

        <section className="watchlist-section">
          <Watchlist
            players={watchlist}
            onRemove={handleRemove}
            loading={loading}
            onPlayerClick={setSelectedPlayer}
          />
        </section>
      </main>

      {selectedPlayer && (
        <MatchHistoryModal
          player={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      <footer className="app-footer">
        <p>
          LoL Rank Checker &middot; Powered by{' '}
          <a href="https://developer.riotgames.com/" target="_blank" rel="noreferrer">
            Riot Games API
          </a>
        </p>
        <p className="disclaimer">
          LoL Rank Checker isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games
          or anyone officially involved in producing or managing Riot Games properties.
        </p>
      </footer>
    </div>
  );
}

export default App;
