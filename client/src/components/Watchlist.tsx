import type { PlayerData } from '../api';
import PlayerCard from './PlayerCard';
import './Watchlist.css';

interface WatchlistProps {
    players: PlayerData[];
    onRemove: (puuid: string) => void;
    loading: boolean;
    onPlayerClick?: (player: PlayerData) => void;
}

export default function Watchlist({ players, onRemove, loading, onPlayerClick }: WatchlistProps) {
    if (loading) {
        return (
            <div className="watchlist-loading">
                <div className="loading-spinner" />
                <span>Ładowanie obserwowanych...</span>
            </div>
        );
    }

    if (players.length === 0) {
        return (
            <div className="watchlist-empty">
                <div className="empty-icon">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </div>
                <h3>Brak obserwowanych graczy</h3>
                <p>Wyszukaj gracza powyżej i kliknij "Obserwuj" aby zacząć śledzić jego rangę.</p>
            </div>
        );
    }

    return (
        <div className="watchlist">
            <div className="watchlist-header">
                <h2 className="watchlist-title">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                    Obserwowani
                    <span className="watchlist-count">{players.length}</span>
                </h2>
                <span className="watchlist-hint">Auto-odświeżanie: co 10 min (idle) / co 2 min (w grze)</span>
            </div>
            <div className="watchlist-grid">
                {players.map((player) => (
                    <PlayerCard
                        key={player.puuid}
                        player={player}
                        onRemove={onRemove}
                        onClick={onPlayerClick}
                        showRemove
                    />
                ))}
            </div>
        </div>
    );
}
