import { useState, useEffect, type FormEvent } from 'react';
import {
    searchPlayer,
    getPlatforms,
    type PlayerData,
    type PlatformOption,
} from '../api';
import './SearchBar.css';

interface SearchBarProps {
    onWatch: (player: PlayerData) => void;
    watchedPuuids: Set<string>;
    onPlayerClick?: (player: PlayerData) => void;
}

export default function SearchBar({ onWatch, watchedPuuids, onPlayerClick }: SearchBarProps) {
    const [name, setName] = useState('');
    const [tag, setTag] = useState('');
    const [platform, setPlatform] = useState('euw1');
    const [platforms, setPlatforms] = useState<PlatformOption[]>([]);
    const [result, setResult] = useState<PlayerData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        getPlatforms().then(setPlatforms).catch(console.error);
    }, []);

    const handleSearch = async (e: FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !tag.trim()) return;

        setLoading(true);
        setError('');
        setResult(null);

        try {
            const data = await searchPlayer(name.trim(), tag.trim(), platform);
            setResult(data);
        } catch (err: any) {
            setError(err.message || 'Nie znaleziono gracza');
        } finally {
            setLoading(false);
        }
    };

    const tierToColor = (tier: string): string => {
        const colors: Record<string, string> = {
            IRON: '#6b6b6b',
            BRONZE: '#a0522d',
            SILVER: '#c0c0c0',
            GOLD: '#ffd700',
            PLATINUM: '#00cec9',
            EMERALD: '#2ecc71',
            DIAMOND: '#b9f2ff',
            MASTER: '#9b59b6',
            GRANDMASTER: '#e74c3c',
            CHALLENGER: '#f1c40f',
        };
        return colors[tier] || '#888';
    };

    return (
        <div className="search-section">
            <form className="search-form" onSubmit={handleSearch}>
                <div className="search-inputs">
                    <div className="input-group">
                        <label htmlFor="game-name">Nazwa gracza</label>
                        <input
                            id="game-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="np. Faker"
                            required
                        />
                    </div>
                    <div className="input-separator">#</div>
                    <div className="input-group tag-group">
                        <label htmlFor="tag-line">Tag</label>
                        <input
                            id="tag-line"
                            type="text"
                            value={tag}
                            onChange={(e) => setTag(e.target.value)}
                            placeholder="np. KR1"
                            required
                        />
                    </div>
                    <div className="input-group platform-group">
                        <label htmlFor="platform-select">Serwer</label>
                        <select
                            id="platform-select"
                            value={platform}
                            onChange={(e) => setPlatform(e.target.value)}
                        >
                            {platforms.map((p) => (
                                <option key={p.key} value={p.key}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <button
                        type="submit"
                        className="search-btn"
                        disabled={loading}
                    >
                        {loading ? (
                            <span className="spinner"></span>
                        ) : (
                            <>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                Szukaj
                            </>
                        )}
                    </button>
                </div>
            </form>

            {error && (
                <div className="search-error">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                    {error}
                </div>
            )}

            {result && (
                <div className="search-result">
                    <div
                        className={`result-card ${onPlayerClick ? 'clickable' : ''}`}
                        onClick={() => onPlayerClick?.(result)}
                    >
                        <div className="result-hero">
                            <img
                                className="result-icon"
                                src={`https://ddragon.leagueoflegends.com/cdn/14.4.1/img/profileicon/${result.profileIconId}.png`}
                                alt="Profile Icon"
                            />
                            <div className="result-identity">
                                <h3 className="result-name">
                                    {result.gameName}
                                    <span className="result-tag">#{result.tagLine}</span>
                                </h3>
                                <span className="result-level">Poziom {result.summonerLevel}</span>
                            </div>
                            <button
                                className={`watch-btn ${watchedPuuids.has(result.puuid) ? 'watched' : ''}`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onWatch(result);
                                }}
                                disabled={watchedPuuids.has(result.puuid)}
                            >
                                {watchedPuuids.has(result.puuid) ? (
                                    <>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                        Obserwowany
                                    </>
                                ) : (
                                    <>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                        Obserwuj
                                    </>
                                )}
                            </button>
                        </div>

                        {result.ranked.length > 0 ? (
                            <div className="result-ranks-grid">
                                {result.ranked.map((r) => {
                                    const winRate = ((r.wins / (r.wins + r.losses)) * 100);
                                    const totalGames = r.wins + r.losses;
                                    const color = tierToColor(r.tier);
                                    return (
                                        <div key={r.queueType} className="rank-panel" style={{ borderColor: `${color}40` }}>
                                            <div className="rank-panel-glow" style={{ background: `radial-gradient(ellipse at top, ${color}12, transparent 70%)` }} />
                                            <span className="rank-queue-label">
                                                {r.queueType === 'RANKED_SOLO_5x5' ? 'Solo/Duo' : r.queueType === 'RANKED_FLEX_SR' ? 'Flex 5v5' : r.queueType}
                                            </span>
                                            <div className="rank-main">
                                                <span className="rank-tier-big" style={{ color }}>{r.tier}</span>
                                                <span className="rank-division-big" style={{ color }}>{r.rank}</span>
                                            </div>
                                            <span className="rank-lp-big">{r.leaguePoints} LP</span>
                                            <div className="rank-stats-row">
                                                <div className="stat-box win">
                                                    <span className="stat-value">{r.wins}</span>
                                                    <span className="stat-label">Wygrane</span>
                                                </div>
                                                <div className="stat-box winrate-box">
                                                    <div className="winrate-circle" style={{
                                                        background: `conic-gradient(${winRate >= 50 ? '#2ecc71' : '#e74c3c'} ${winRate * 3.6}deg, rgba(255,255,255,0.08) 0deg)`
                                                    }}>
                                                        <span className="winrate-value">{winRate.toFixed(0)}%</span>
                                                    </div>
                                                    <span className="stat-label">Winrate</span>
                                                </div>
                                                <div className="stat-box loss">
                                                    <span className="stat-value">{r.losses}</span>
                                                    <span className="stat-label">Przegrane</span>
                                                </div>
                                            </div>
                                            <span className="rank-total-games">{totalGames} rozegranych gier</span>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="unranked-panel">
                                <span className="unranked-icon">🎮</span>
                                <span className="unranked-text">Gracz nie posiada rangi w tym sezonie</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
