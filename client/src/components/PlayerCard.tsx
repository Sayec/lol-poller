import { useState, useEffect } from 'react';
import type { PlayerData, DailySnapshot } from '../api';
import { useDDragonVersion, profileIconUrl } from '../DDragonVersionContext';
import './PlayerCard.css';

interface PlayerCardProps {
    player: PlayerData;
    onRemove?: (puuid: string) => void;
    showRemove?: boolean;
    onClick?: (player: PlayerData) => void;
}

const TIER_COLORS: Record<string, string> = {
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

const PLATFORM_LABELS: Record<string, string> = {
    br1: 'BR', eun1: 'EUNE', euw1: 'EUW', jp1: 'JP', kr: 'KR',
    la1: 'LAN', la2: 'LAS', me1: 'ME', na1: 'NA', oc1: 'OCE',
    ph2: 'PH', ru: 'RU', sg2: 'SG', th2: 'TH', tr1: 'TR',
    tw2: 'TW', vn2: 'VN',
};

// Convert tier + rank + LP into a single absolute LP number for comparison
const TIER_ORDER: Record<string, number> = {
    IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3,
    PLATINUM: 4, EMERALD: 5, DIAMOND: 6,
    MASTER: 7, GRANDMASTER: 8, CHALLENGER: 9,
};
const RANK_ORDER: Record<string, number> = { IV: 0, III: 1, II: 2, I: 3 };

function toAbsoluteLP(tier: string, rank: string, lp: number): number {
    const tierIdx = TIER_ORDER[tier] ?? 0;
    const tierValue = tierIdx * 400;
    // Master+ (idx >= 7) has no rank divisions — LP accumulates without subdivision
    const rankValue = tierIdx >= 7 ? 0 : (RANK_ORDER[rank] ?? 0) * 100;
    return tierValue + rankValue + lp;
}

// Utility to format ms into MM:SS
function formatElapsed(elapsedMs: number): string {
    if (elapsedMs < 0) return '00:00'; // match hasn't technically started yet
    const totalSecs = Math.floor(elapsedMs / 1000);
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

// Compute LP diff between current ranked entry and yesterday's snapshot
function getLpChange(
    entry: { queueType: string; leaguePoints: number; tier: string; rank: string },
    snapshots?: DailySnapshot[]
): { lpDiff: number; gamesDiff: number } | null {
    if (!snapshots || snapshots.length === 0) return null;

    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const yesterdaySnap = snapshots.find(
        (s) => s.date === yesterday && s.queueType === entry.queueType
    );
    const todaySnap = snapshots.find(
        (s) => s.date === today && s.queueType === entry.queueType
    );

    const compareSnap = todaySnap || yesterdaySnap;
    if (!compareSnap) return null;

    const currentAbsLP = toAbsoluteLP(entry.tier, entry.rank, entry.leaguePoints);
    const snapAbsLP = toAbsoluteLP(compareSnap.tier, compareSnap.rank, compareSnap.leaguePoints);
    const lpDiff = currentAbsLP - snapAbsLP;
    const gamesDiff = 0;

    if (!yesterdaySnap && lpDiff === 0) return null;

    return { lpDiff, gamesDiff };
}

function GameTimer({ startTime }: { startTime: number }) {
    const [elapsed, setElapsed] = useState(Date.now() - startTime);

    useEffect(() => {
        const intervalId = setInterval(() => {
            setElapsed(Date.now() - startTime);
        }, 1000);
        return () => clearInterval(intervalId);
    }, [startTime]);

    return <span className="in-game-timer">({formatElapsed(elapsed)})</span>;
}

export default function PlayerCard({ player, onRemove, showRemove = true, onClick }: PlayerCardProps) {
    const ddVersion = useDDragonVersion();
    const soloQueue = player.ranked.find((r) => r.queueType === 'RANKED_SOLO_5x5');
    const flexQueue = player.ranked.find((r) => r.queueType === 'RANKED_FLEX_SR');
    const primaryRank = soloQueue || flexQueue || null;

    const tierColor = primaryRank ? TIER_COLORS[primaryRank.tier] || '#888' : '#555';
    const lastUpdated = new Date(player.lastUpdated);
    const timeAgo = getTimeAgo(lastUpdated);

    return (
        <div
            className={`player-card ${onClick ? 'clickable' : ''}`}
            style={{ borderColor: `${tierColor}40` }}
            onClick={() => onClick?.(player)}
        >
            <div className="card-glow" style={{ background: `radial-gradient(ellipse at top, ${tierColor}15, transparent 70%)` }} />

            <div className="card-header">
                <img
                    className="card-icon"
                    src={profileIconUrl(ddVersion, player.profileIconId)}
                    alt="Profile Icon"
                />
                <div className="card-identity">
                    <h3 className="card-name">
                        {player.gameName}
                        <span className="card-tag">#{player.tagLine}</span>
                    </h3>
                    <div className="card-meta">
                        <span className="card-platform">{PLATFORM_LABELS[player.platform] || player.platform}</span>
                        <span className="card-level">Lv. {player.summonerLevel}</span>
                    </div>
                    {player.inGame && (
                        <div className="in-game-badge">
                            <span className="pulse-dot"></span>
                            <span className="in-game-text">
                                W grze: <strong>{player.inGameChampionName || 'Champion'}</strong>
                                {player.inGameStartTime && (
                                    <> <GameTimer startTime={player.inGameStartTime} /></>
                                )}
                            </span>
                        </div>
                    )}
                </div>
                {showRemove && onRemove && (
                    <button
                        className="remove-btn"
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemove(player.puuid);
                        }}
                        title="Usuń z obserwowanych"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                )}
            </div>

            <div className="card-ranks">
                {soloQueue && (
                    <RankDisplay
                        entry={soloQueue}
                        label="Solo/Duo"
                        color={TIER_COLORS[soloQueue.tier]}
                        lpChange={getLpChange(soloQueue, player.dailySnapshots)}
                    />
                )}
                {flexQueue && (
                    <RankDisplay
                        entry={flexQueue}
                        label="Flex"
                        color={TIER_COLORS[flexQueue.tier]}
                        lpChange={getLpChange(flexQueue, player.dailySnapshots)}
                    />
                )}
                {!soloQueue && !flexQueue && (
                    <div className="no-rank">
                        <span className="no-rank-text">Unranked</span>
                    </div>
                )}
            </div>

            <div className="card-footer">
                <span className="update-time" title={lastUpdated.toLocaleString()}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                    </svg>
                    {timeAgo}
                </span>
            </div>
        </div>
    );
}

function RankDisplay({
    entry,
    label,
    color,
    lpChange,
}: {
    entry: any;
    label: string;
    color?: string;
    lpChange: { lpDiff: number } | null;
}) {
    const winRate = ((entry.wins / (entry.wins + entry.losses)) * 100).toFixed(0);
    return (
        <div className="rank-display" style={{ borderColor: `${color}40` }}>
            <span className="rank-label">{label}</span>
            <span className="rank-tier-text" style={{ color: color }}>
                {entry.tier} {entry.rank}
            </span>
            <div className="rank-lp-row">
                <span className="rank-lp-text">{entry.leaguePoints} LP</span>
                {lpChange && lpChange.lpDiff !== 0 && (
                    <span
                        className={`lp-change ${lpChange.lpDiff > 0 ? 'lp-up' : 'lp-down'}`}
                    >
                        {lpChange.lpDiff > 0 ? '▲' : '▼'} {lpChange.lpDiff > 0 ? '+' : ''}{lpChange.lpDiff} LP dziś
                    </span>
                )}
            </div>
            <div className="rank-stats">
                <span className="wins">{entry.wins}W</span>
                <span className="losses">{entry.losses}L</span>
                <span className="winrate">{winRate}%</span>
            </div>
            <div className="winrate-bar">
                <div
                    className="winrate-fill"
                    style={{
                        width: `${winRate}%`,
                        background: `linear-gradient(90deg, ${Number(winRate) >= 50 ? '#2ecc71' : '#e74c3c'}, ${Number(winRate) >= 50 ? '#27ae60' : '#c0392b'})`,
                    }}
                />
            </div>
        </div>
    );
}

function getTimeAgo(date: Date): string {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'właśnie teraz';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min temu`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h temu`;
    const days = Math.floor(hours / 24);
    return `${days}d temu`;
}
