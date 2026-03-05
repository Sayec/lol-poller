import type { DailySnapshot } from '../api';
import './LpHistoryChart.css';

interface LpHistoryChartProps {
    snapshots: DailySnapshot[];
    loading: boolean;
    queueType?: string;
}

const TIER_ORDER: Record<string, number> = {
    IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3,
    PLATINUM: 4, EMERALD: 5, DIAMOND: 6,
    MASTER: 7, GRANDMASTER: 8, CHALLENGER: 9,
};
const RANK_ORDER: Record<string, number> = { IV: 0, III: 1, II: 2, I: 3 };

function toAbsoluteLP(tier: string, rank: string, lp: number): number {
    const tierValue = (TIER_ORDER[tier] ?? 0) * 400;
    const rankValue = (RANK_ORDER[rank] ?? 0) * 100;
    return tierValue + rankValue + lp;
}

function formatDateLabel(dateStr: string): string {
    // dateStr = "YYYY-MM-DD"
    const [, month, day] = dateStr.split('-');
    return `${parseInt(day, 10)}.${parseInt(month, 10).toString().padStart(2, '0')}`;
}

function formatAbsLP(absLP: number): string {
    const tier = Math.floor(absLP / 400);
    const remainder = absLP % 400;
    const rank = Math.floor(remainder / 100);
    const lp = remainder % 100;

    const tierNames = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
    const rankNames = ['IV', 'III', 'II', 'I'];

    if (tier >= 7) {
        // Master+ — no rank divisions
        return `${tierNames[tier]} ${lp} LP`;
    }
    return `${tierNames[tier]} ${rankNames[rank]} ${lp} LP`;
}

export default function LpHistoryChart({ snapshots, loading, queueType = 'RANKED_SOLO_5x5' }: LpHistoryChartProps) {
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

    if (filtered.length < 1) {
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

    // Build chart data
    const points = filtered.map(s => ({
        date: s.date,
        label: formatDateLabel(s.date),
        absLP: toAbsoluteLP(s.tier, s.rank, s.leaguePoints),
        isToday: s.date === today,
        snap: s,
    }));

    const minLP = Math.min(...points.map(p => p.absLP));
    const maxLP = Math.max(...points.map(p => p.absLP));
    const lpPadding = Math.max((maxLP - minLP) * 0.15, 50); // at least 50 LP padding
    const yMin = Math.max(0, minLP - lpPadding);
    const yMax = maxLP + lpPadding;
    const yRange = yMax - yMin;

    // SVG dimensions
    const svgW = 340;
    const svgH = 200;
    const padL = 8;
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
                                    {formatAbsLP(p.absLP)}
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
