import { useState, useEffect } from 'react';
import { getPlayerMatches, getLpHistory, type PlayerData, type MatchData, type DailySnapshot } from '../api';
import { useDDragonVersion, championIconUrl } from '../DDragonVersionContext';
import LpHistoryChart from './LpHistoryChart';
import './MatchHistoryModal.css';

function formatGameDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
}

interface MatchHistoryModalProps {
    player: PlayerData;
    onClose: () => void;
}

export default function MatchHistoryModal({ player, onClose }: MatchHistoryModalProps) {
    const ddVersion = useDDragonVersion();
    const [matches, setMatches] = useState<MatchData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [lpHistory, setLpHistory] = useState<DailySnapshot[]>([]);
    const [lpLoading, setLpLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        setError('');
        setLpLoading(true);

        // Fetch match history
        getPlayerMatches(player.platform, player.puuid, 5)
            .then(data => {
                if (isMounted) {
                    setMatches(data);
                    setLoading(false);
                }
            })
            .catch(err => {
                if (isMounted) {
                    setError(err.message || 'Nie udało się pobrać historii meczów.');
                    setLoading(false);
                }
            });

        // Fetch LP history (daily snapshots from watchlist)
        getLpHistory(player.puuid)
            .then(data => {
                if (isMounted) {
                    setLpHistory(data);
                    setLpLoading(false);
                }
            })
            .catch(() => {
                if (isMounted) setLpLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [player]);

    // Close on escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>
                        <span className="highlight">{player.gameName}</span>#{player.tagLine}
                    </h2>
                    <button className="close-btn" onClick={onClose} aria-label="Zamknij">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="modal-body">
                    <div className="modal-columns">
                        {/* Left: Match history */}
                        <div className="modal-panel">
                            <h3 className="panel-title">Ostatnie mecze</h3>
                            {loading ? (
                                <div className="match-loading">
                                    <div className="spinner" />
                                    <span>Pobieranie historii (do 5 meczów)...</span>
                                </div>
                            ) : error ? (
                                <div className="match-error">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <circle cx="12" cy="12" r="10" />
                                        <line x1="15" y1="9" x2="9" y2="15" />
                                        <line x1="9" y1="9" x2="15" y2="15" />
                                    </svg>
                                    {error}
                                </div>
                            ) : matches.length === 0 ? (
                                <div className="match-empty">Brak rozegranych meczów w ostatnim czasie.</div>
                            ) : (
                                <div className="match-list">
                                    {matches.map(match => {
                                        const kdaRatio = match.deaths === 0
                                            ? 'Perfect'
                                            : ((match.kills + match.assists) / match.deaths).toFixed(2);

                                        const timeAgo = getTimeAgo(match.gameCreation);
                                        const matchDuration = formatGameDuration(match.gameDuration);
                                        const isRemake = match.gameDuration < 300;

                                        const matchStatusClass = isRemake ? 'remake' : (match.win ? 'win' : 'loss');
                                        const matchResultText = isRemake ? 'Remake' : (match.win ? 'Zwycięstwo' : 'Porażka');

                                        return (
                                            <div key={match.matchId} className={`match-item ${matchStatusClass}`}>
                                                <div className="match-result-indicator" />

                                                <div className="match-champion">
                                                    <img
                                                        src={championIconUrl(ddVersion, match.championName)}
                                                        alt={match.championName}
                                                        onError={(e) => {
                                                            (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="%23333"><rect width="48" height="48"/></svg>';
                                                        }}
                                                    />
                                                    <div className="match-info">
                                                        <span className="champion-name">{match.championName}</span>
                                                        <span className="match-time">{timeAgo}</span>
                                                        <span className="match-duration">{matchDuration}</span>
                                                    </div>
                                                </div>

                                                <div className="match-kda">
                                                    <span className="kda-stats">
                                                        {match.kills} / <span className="deaths">{match.deaths}</span> / {match.assists}
                                                    </span>
                                                    <span className="kda-ratio">{kdaRatio} KDA</span>
                                                </div>

                                                <div className="match-result-text">
                                                    {matchResultText}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Right: LP history chart */}
                        <div className="modal-panel">
                            <h3 className="panel-title lp-panel-title">Historia LP — ostatnie 7 dni</h3>
                            <div className="modal-panel-chart">
                                <LpHistoryChart
                                    snapshots={lpHistory}
                                    loading={lpLoading}
                                    currentRanked={player.ranked.find(r => r.queueType === 'RANKED_SOLO_5x5') ?? player.ranked[0]}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function getTimeAgo(epochMs: number): string {
    const seconds = Math.floor((Date.now() - epochMs) / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d temu`;
    if (hours > 0) return `${hours}h temu`;
    if (minutes > 0) return `${minutes} min temu`;
    return 'właśnie teraz';
}
