import type { DailySnapshot, RankedEntry } from '../api';
import './LpHistoryChart.css';

interface LpHistoryChartProps {
    snapshots: DailySnapshot[];
    loading: boolean;
    currentRanked?: RankedEntry;   // live current LP for today's data point
    queueType?: string;
}

const TIER_ORDER: Record<string, number> = {
    IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3,
    PLATINUM: 4, EMERALD: 5, DIAMOND: 6,
    MASTER: 7, GRANDMASTER: 8, CHALLENGER: 9,
};
const RANK_ORDER: Record<string, number> = { IV: 0, III: 1, II: 2, I: 3 };

function toAbsoluteLP(tier: string, rank: string, lp: number): number {
    const tierIdx = TIER_ORDER[tier] ?? 0;
    const tierValue = tierIdx * 400;
    // Master+ has no rank divisions — LP can exceed 100
    const rankValue = tierIdx >= 7 ? 0 : (RANK_ORDER[rank] ?? 0) * 100;
    return tierValue + rankValue + lp;
}

function formatDateLabel(dateStr: string): string {
    // dateStr = "YYYY-MM-DD"
    const [, month, day] = dateStr.split('-');
    return `${parseInt(day, 10)}.${parseInt(month, 10).toString().padStart(2, '0')}`;
}

/** Shift a YYYY-MM-DD date back by 1 day. Used because snapshots are recorded
 *  at the start of day D, so they represent the LP at the end of day D-1. */
function shiftDateBack(dateStr: string): string {
    const d = new Date(dateStr + 'T12:00:00'); // noon avoids any DST issues
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
}

function formatSnapshotLabel(snap: DailySnapshot): string {
    const tierIdx = TIER_ORDER[snap.tier] ?? 0;
    if (tierIdx >= 7) {
        // Master+ — no rank divisions
        return `${snap.tier} ${snap.leaguePoints} LP`;
    }
    return `${snap.tier} ${snap.rank} ${snap.leaguePoints} LP`;
}

const TIER_SHORT_NAMES: Record<number, string> = {
    0: 'I', 1: 'B', 2: 'S', 3: 'G', 4: 'P', 5: 'E', 6: 'D',
    7: 'M', 8: 'GM', 9: 'C'
};

const RANK_SHORT_NAMES: Record<number, string> = {
    0: '4', 1: '3', 2: '2', 3: '1' // IV, III, II, I -> 4, 3, 2, 1
};

function formatAbsoluteLP(absLP: number): string {
    const clampedLP = Math.max(0, absLP);
    const tierIdx = Math.floor(clampedLP / 400);

    if (tierIdx >= 7) {
        const lp = Math.round(clampedLP - (tierIdx * 400));
        return `${TIER_SHORT_NAMES[Math.min(tierIdx, 9)] || 'C'} ${lp}`;
    }

    const remainderAfterTier = clampedLP - (tierIdx * 400);
    const rankIdx = Math.floor(remainderAfterTier / 100);
    const lp = Math.round(remainderAfterTier - (rankIdx * 100));

    const tierStr = TIER_SHORT_NAMES[tierIdx] || '?';
    const rankStr = RANK_SHORT_NAMES[Math.min(Math.max(rankIdx, 0), 3)] || '?';

    return `${tierStr}${rankStr} ${lp}`;
}

export default function LpHistoryChart({ snapshots, loading, currentRanked, queueType = 'RANKED_SOLO_5x5' }: LpHistoryChartProps) {
    // Note: title is rendered by the parent (MatchHistoryModal) for alignment
    const today = new Date().toISOString().slice(0, 10);

    const filtered = snapshots
        .filter(s => s.queueType === queueType)
        .sort((a, b) => a.date.localeCompare(b.date));

    if (loading) {
        return (
            <div className="lp-chart-container lp-chart-loading" style={{ flex: 1 }}>
                <div className="spinner" />
                <span>Pobieranie historii LP…</span>
            </div>
        );
    }

    const hasAnyData = filtered.length >= 1 || currentRanked != null;
    if (!hasAnyData) {
        return (
            <div className="lp-chart-container lp-chart-empty" style={{ flex: 1 }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                <p>Za mało danych do wyświetlenia wykresu LP.</p>
                <span>Dane pojawiają się po przypisaniu gracza do obserwowanych i zalogowaniu kilku sesji grania.</span>
            </div>
        );
    }

    // Build chart data.
    // Snapshots are taken at the start of day D, so they represent LP at end of D-1.
    // We shift display dates back by 1 day so the timeline is accurate.
    const points: Array<{
        date: string;
        label: string;
        absLP: number;
        isToday: boolean;
        tooltipLabel: string;
    }> = filtered.map(s => {
        const displayDate = shiftDateBack(s.date);
        return {
            date: displayDate,
            label: formatDateLabel(displayDate),
            absLP: toAbsoluteLP(s.tier, s.rank, s.leaguePoints),
            isToday: false, // historical snapshots are never "today"
            tooltipLabel: formatSnapshotLabel(s),
        };
    });

    // Add live "today" point from current ranked data (actual current LP)
    if (currentRanked) {
        const tierIdx = TIER_ORDER[currentRanked.tier] ?? 0;
        const liveLabel = tierIdx >= 7
            ? `${currentRanked.tier} ${currentRanked.leaguePoints} LP`
            : `${currentRanked.tier} ${currentRanked.rank} ${currentRanked.leaguePoints} LP`;
        // Only add today if not already present (avoid duplicate key)
        if (!points.some(p => p.date === today)) {
            points.push({
                date: today,
                label: formatDateLabel(today),
                absLP: toAbsoluteLP(currentRanked.tier, currentRanked.rank, currentRanked.leaguePoints),
                isToday: true,
                tooltipLabel: liveLabel,
            });
        }
    }

    // Sort by date ascending
    points.sort((a, b) => a.date.localeCompare(b.date));

    const minLP = Math.min(...points.map(p => p.absLP));
    const maxLP = Math.max(...points.map(p => p.absLP));
    const lpPadding = Math.max((maxLP - minLP) * 0.15, 50); // at least 50 LP padding
    const yMin = Math.max(0, minLP - lpPadding);
    const yMax = maxLP + lpPadding;
    const yRange = yMax - yMin;

    // SVG dimensions
    const svgW = 340;
    const svgH = 200;
    const padL = 44;
    const padR = 8;
    const padT = 16;
    const padB = 32; // room for x-axis labels

    const chartW = svgW - padL - padR;
    const chartH = svgH - padT - padB;

    const n = points.length;

    function xOf(i: number): number {
        return padL + (i / (n - 1)) * chartW;
    }

    function yOf(absLP: number): number {
        return padT + chartH - ((absLP - yMin) / yRange) * chartH;
    }

    // Build smooth polyline path
    const coords = points.map((p, i) => `${xOf(i)},${yOf(p.absLP)}`);
    const linePath = `M ${coords.join(' L ')}`;

    // Area fill path (close to bottom)
    const areaPath = `M ${xOf(0)},${yOf(points[0].absLP)} L ${coords.join(' L ')} L ${xOf(n - 1)},${padT + chartH} L ${xOf(0)},${padT + chartH} Z`;

    // Y-axis gridlines (3 lines: min, mid, max)
    const gridValues = [yMin, (yMin + yMax) / 2, yMax];

    return (
        <div className="lp-chart-container">
            <div className="lp-chart-svg-wrap">
                <svg viewBox={`0 0 ${svgW} ${svgH}`} className="lp-chart-svg" aria-label="Wykres LP">
                    <defs>
                        <linearGradient id="lpGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ffd700" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="#ffd700" stopOpacity="0.02" />
                        </linearGradient>
                    </defs>

                    {/* Grid lines */}
                    {gridValues.map((v, idx) => (
                        <g key={idx}>
                            <text
                                x={padL - 6}
                                y={yOf(v) + 3}
                                textAnchor="end"
                                fill="rgba(255,255,255,0.4)"
                                fontSize="9"
                            >
                                {formatAbsoluteLP(v)}
                            </text>
                            <line
                                x1={padL}
                                y1={yOf(v)}
                                x2={padL + chartW}
                                y2={yOf(v)}
                                stroke="rgba(255,255,255,0.07)"
                                strokeWidth="1"
                            />
                        </g>
                    ))}

                    {/* Area fill */}
                    <path d={areaPath} fill="url(#lpGradient)" />

                    {/* Line */}
                    <path d={linePath} fill="none" stroke="#ffd700" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

                    {/* Data points + tooltips */}
                    {points.map((p, i) => (
                        <g key={p.date} className="lp-chart-point-group">
                            {/* Invisible hover target */}
                            <rect
                                x={xOf(i) - 14}
                                y={padT}
                                width={28}
                                height={chartH}
                                fill="transparent"
                                className="lp-chart-hover-zone"
                            />

                            {/* Dot */}
                            <circle
                                cx={xOf(i)}
                                cy={yOf(p.absLP)}
                                r={p.isToday ? 5 : 4}
                                fill={p.isToday ? '#ffd700' : '#1e1e24'}
                                stroke={p.isToday ? '#ffd700' : 'rgba(255,215,0,0.7)'}
                                strokeWidth={p.isToday ? 2 : 1.5}
                                className="lp-chart-dot"
                            />

                            {/* Tooltip */}
                            <g className="lp-chart-tooltip">
                                <rect
                                    x={Math.max(padL, Math.min(xOf(i) - 44, svgW - 92))}
                                    y={yOf(p.absLP) - 38}
                                    width={88}
                                    height={30}
                                    rx={6}
                                    fill="#25252c"
                                    stroke="rgba(255,215,0,0.3)"
                                    strokeWidth="1"
                                />
                                <text
                                    x={Math.max(padL, Math.min(xOf(i) - 44, svgW - 92)) + 44}
                                    y={yOf(p.absLP) - 24}
                                    textAnchor="middle"
                                    fill="#ffd700"
                                    fontSize="9"
                                    fontWeight="700"
                                >
                                    {p.tooltipLabel}
                                </text>
                                <text
                                    x={Math.max(padL, Math.min(xOf(i) - 44, svgW - 92)) + 44}
                                    y={yOf(p.absLP) - 13}
                                    textAnchor="middle"
                                    fill="rgba(255,255,255,0.5)"
                                    fontSize="8"
                                >
                                    {p.label}
                                </text>
                            </g>

                            {/* X-axis label */}
                            <text
                                x={xOf(i)}
                                y={svgH - 8}
                                textAnchor="middle"
                                fill={p.isToday ? '#ffd700' : 'rgba(255,255,255,0.4)'}
                                fontSize="9"
                                fontWeight={p.isToday ? '700' : '400'}
                            >
                                {p.label}
                            </text>
                        </g>
                    ))}
                </svg>
            </div>
        </div>
    );
}
