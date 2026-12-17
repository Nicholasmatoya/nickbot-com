/**
 * Prediction-digit entry analyzer.
 *
 * The trader picks a contract mode and a prediction digit; the analyzer scores the
 * current digit distribution for that exact setup and tells them when to enter.
 *
 * Terminology used in the UI:
 * - green digit: the most frequent digit in the window
 * - red digit: the least frequent digit in the window
 * - cursor: the newest tick's last digit
 */

export type TEntryMode = 'OVER' | 'UNDER' | 'MATCHES' | 'DIFFERS' | 'EVEN' | 'ODD';

export type TEntryStatus = 'COLLECTING' | 'ENTER' | 'GOOD' | 'WAIT';

export type TEntryCheck = {
    label: string;
    pass: boolean;
    required: boolean;
};

export type TEntryAnalysis = {
    status: TEntryStatus;
    contract: string;
    prediction: number | null;
    score: number;
    checks: TEntryCheck[];
    message: string;
};

export type TDigitSnapshot = {
    total: number;
    pct: number[];
    green: number;
    red: number;
    cursor: number | null;
    even_pct: number;
    odd_pct: number;
};

export const ENTRY_MIN_TICKS = 30;
export const ZONE_LIMIT_PCT = 10.5;
export const GREEN_DISTANCE = 3;

export const ENTRY_CONTRACTS: Record<TEntryMode, string> = {
    OVER: 'DIGITOVER',
    UNDER: 'DIGITUNDER',
    MATCHES: 'DIGITMATCH',
    DIFFERS: 'DIGITDIFF',
    EVEN: 'DIGITEVEN',
    ODD: 'DIGITODD',
};

export const ENTRY_MODE_LABELS: Record<TEntryMode, string> = {
    OVER: 'Over',
    UNDER: 'Under',
    MATCHES: 'Matches',
    DIFFERS: 'Differs',
    EVEN: 'Even',
    ODD: 'Odd',
};

export const isDigitMode = (mode: TEntryMode) => mode !== 'EVEN' && mode !== 'ODD';

export const getPredictionRange = (mode: TEntryMode): [number, number] => {
    if (mode === 'OVER') return [0, 8];
    if (mode === 'UNDER') return [1, 9];
    return [0, 9];
};

export const clampPrediction = (mode: TEntryMode, prediction: number) => {
    const [min, max] = getPredictionRange(mode);
    return Math.min(max, Math.max(min, prediction));
};

export const getDigitSnapshot = (digits: number[], window_size: number): TDigitSnapshot => {
    const recent = digits.slice(-window_size);
    const total = recent.length;
    const counts = Array(10).fill(0);
    recent.forEach(d => counts[d]++);
    const pct = counts.map(c => (total ? (c / total) * 100 : 0));

    let green = 0;
    let red = 0;
    pct.forEach((value, digit) => {
        if (value > pct[green]) green = digit;
        if (value < pct[red]) red = digit;
    });

    const even_pct = total ? (recent.filter(d => d % 2 === 0).length / total) * 100 : 0;

    return {
        total,
        pct,
        green,
        red,
        cursor: total ? recent[total - 1] : null,
        even_pct,
        odd_pct: total ? 100 - even_pct : 0,
    };
};

const fmt = (value: number) => `${value.toFixed(1)}%`;

const buildOverUnderChecks = (snap: TDigitSnapshot, mode: 'OVER' | 'UNDER', p: number): TEntryCheck[] => {
    const is_over = mode === 'OVER';
    const losing = Array.from({ length: 10 }, (_, d) => d).filter(d => (is_over ? d <= p : d >= p));
    const winning_share = Array.from({ length: 10 }, (_, d) => d)
        .filter(d => (is_over ? d > p : d < p))
        .reduce((sum, d) => sum + snap.pct[d], 0);
    const expected_share = (is_over ? 9 - p : p) * 10;
    const zone_label = is_over ? `0–${p}` : `${p}–9`;
    const green_ok = is_over ? snap.green >= p + GREEN_DISTANCE : snap.green <= p - GREEN_DISTANCE;
    const cursor_ok = snap.cursor !== null && (is_over ? snap.cursor <= p : snap.cursor >= p);

    return [
        {
            label: `Digits ${zone_label} each below ${ZONE_LIMIT_PCT}%`,
            pass: losing.every(d => snap.pct[d] < ZONE_LIMIT_PCT),
            required: true,
        },
        {
            label: `Green digit (${snap.green}) is ${GREEN_DISTANCE}+ digits ${is_over ? 'above' : 'below'} ${p}`,
            pass: green_ok,
            required: true,
        },
        {
            label: `Cursor (${snap.cursor ?? '–'}) is on the ${zone_label} zone — bounce entry`,
            pass: cursor_ok,
            required: true,
        },
        {
            label: `Winning zone at ${fmt(winning_share)} (expected ${expected_share}%)`,
            pass: winning_share >= expected_share,
            required: false,
        },
        {
            label: `Red digit (${snap.red}) sits in the ${zone_label} zone`,
            pass: losing.includes(snap.red),
            required: false,
        },
    ];
};

const buildMatchesChecks = (snap: TDigitSnapshot, p: number, recent: number[]): TEntryCheck[] => {
    const last5 = recent.slice(-5);
    const top_gap = snap.pct[snap.green] - snap.pct[p];
    return [
        { label: `Digit ${p} is hot at ${fmt(snap.pct[p])} (needs 12%+)`, pass: snap.pct[p] >= 12, required: true },
        {
            label: `Digit ${p} is the green digit or within 1% of it`,
            pass: snap.green === p || top_gap <= 1,
            required: true,
        },
        { label: `Digit ${p} appeared in the last 5 ticks`, pass: last5.includes(p), required: true },
        { label: `Cursor (${snap.cursor ?? '–'}) paused off ${p}`, pass: snap.cursor !== p, required: false },
    ];
};

const buildDiffersChecks = (snap: TDigitSnapshot, p: number, recent: number[]): TEntryCheck[] => {
    const last2 = recent.slice(-2);
    return [
        {
            label: `Digit ${p} is cold at ${fmt(snap.pct[p])} (below ${ZONE_LIMIT_PCT}%)`,
            pass: snap.pct[p] < ZONE_LIMIT_PCT,
            required: true,
        },
        { label: `Digit ${p} is not the green digit (${snap.green})`, pass: snap.green !== p, required: true },
        { label: `Digit ${p} not seen in the last 2 ticks`, pass: !last2.includes(p), required: true },
        {
            label: `Green digit is ${GREEN_DISTANCE}+ digits away from ${p}`,
            pass: Math.abs(snap.green - p) >= GREEN_DISTANCE,
            required: false,
        },
        { label: `Digit ${p} is the red digit`, pass: snap.red === p, required: false },
    ];
};

const buildParityChecks = (snap: TDigitSnapshot, mode: 'EVEN' | 'ODD', recent: number[]): TEntryCheck[] => {
    const is_even = mode === 'EVEN';
    const share = is_even ? snap.even_pct : snap.odd_pct;
    const matches = (d: number) => (d % 2 === 0) === is_even;
    const name = is_even ? 'Even' : 'Odd';
    const last2 = recent.slice(-2);
    return [
        { label: `${name} share at ${fmt(share)} (needs 52%+)`, pass: share >= 52, required: true },
        { label: `Green digit (${snap.green}) is ${name}`, pass: matches(snap.green), required: true },
        { label: `Cursor (${snap.cursor ?? '–'}) is ${name}`, pass: snap.cursor !== null && matches(snap.cursor), required: true },
        { label: `Last 2 ticks both ${name}`, pass: last2.length === 2 && last2.every(matches), required: false },
        { label: `Red digit (${snap.red}) is not ${name}`, pass: !matches(snap.red), required: false },
    ];
};

export const analyzeEntry = (
    digits: number[],
    mode: TEntryMode,
    prediction: number,
    window_size: number
): TEntryAnalysis => {
    const contract = ENTRY_CONTRACTS[mode];
    const digit_mode = isDigitMode(mode);
    const p = clampPrediction(mode, prediction);
    const needed = Math.min(window_size, ENTRY_MIN_TICKS);

    if (digits.length < needed) {
        return {
            status: 'COLLECTING',
            contract,
            prediction: digit_mode ? p : null,
            score: 0,
            checks: [],
            message: `Collecting ticks: ${digits.length}/${needed}`,
        };
    }

    const recent = digits.slice(-window_size);
    const snap = getDigitSnapshot(digits, window_size);

    let checks: TEntryCheck[];
    if (mode === 'OVER' || mode === 'UNDER') checks = buildOverUnderChecks(snap, mode, p);
    else if (mode === 'MATCHES') checks = buildMatchesChecks(snap, p, recent);
    else if (mode === 'DIFFERS') checks = buildDiffersChecks(snap, p, recent);
    else checks = buildParityChecks(snap, mode, recent);

    const score = Math.round((checks.filter(c => c.pass).length / checks.length) * 100);
    const required = checks.filter(c => c.required);
    const required_passed = required.every(c => c.pass);
    // The last required check is always the cursor/timing trigger.
    const setup_ready = required.slice(0, -1).every(c => c.pass);
    const target = `${ENTRY_MODE_LABELS[mode]}${digit_mode ? ` ${p}` : ''}`;

    let status: TEntryStatus = 'WAIT';
    let message = `Market is not good for ${target} right now.`;
    if (required_passed) {
        status = 'ENTER';
        message = `Enter ${target} now — all entry conditions are met.`;
    } else if (setup_ready) {
        status = 'GOOD';
        message = `Market is good for ${target}. Wait for the cursor trigger.`;
    }

    return { status, contract, prediction: digit_mode ? p : null, score, checks, message };
};

/** Finds the prediction digit with the strongest setup for a digit mode. */
export const suggestPrediction = (digits: number[], mode: TEntryMode, window_size: number) => {
    if (!isDigitMode(mode)) return null;
    const [min, max] = getPredictionRange(mode);
    const rank: Record<TEntryStatus, number> = { ENTER: 3, GOOD: 2, WAIT: 1, COLLECTING: 0 };
    let best: { prediction: number; analysis: TEntryAnalysis } | null = null;
    for (let d = min; d <= max; d++) {
        const analysis = analyzeEntry(digits, mode, d, window_size);
        if (analysis.status === 'COLLECTING') return null;
        if (
            !best ||
            rank[analysis.status] > rank[best.analysis.status] ||
            (rank[analysis.status] === rank[best.analysis.status] && analysis.score > best.analysis.score)
        ) {
            best = { prediction: d, analysis };
        }
    }
    return best;
};
