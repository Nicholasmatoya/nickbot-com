/**
 * Deriv 40-Tick Multi-Strategy Market Analyzer
 *
 * Strategies are evaluated in priority order and the first matching setup wins:
 * 1. Over/Under  2. Even/Odd exhaustion  3. Differs safe barrier  4. Matches hot cluster
 */

export const ANALYZER_WINDOW_SIZE = 40;

export type TAnalyzerStrategy = 'OVER_UNDER' | 'EVEN_ODD' | 'DIFFERS' | 'MATCHES';

export type TAnalyzerContract = 'DIGITOVER' | 'DIGITUNDER' | 'DIGITEVEN' | 'DIGITODD' | 'DIGITDIFF' | 'DIGITMATCH';

export type TMarketSignal =
    | { ready: false; reason: string }
    | {
          ready: true;
          strategy: TAnalyzerStrategy;
          contract: TAnalyzerContract;
          prediction: number | null;
          reason: string;
      };

export type TDigitStats = {
    counts: number[];
    pct: number[];
    even_pct: number;
    odd_pct: number;
    low_0_to_3_pct: number;
    low_0_to_2_pct: number;
};

export const CONTRACT_LABELS: Record<TAnalyzerContract, string> = {
    DIGITOVER: 'Over',
    DIGITUNDER: 'Under',
    DIGITEVEN: 'Even',
    DIGITODD: 'Odd',
    DIGITDIFF: 'Differs',
    DIGITMATCH: 'Matches',
};

export const STRATEGY_LABELS: Record<TAnalyzerStrategy, string> = {
    OVER_UNDER: 'Over / Under',
    EVEN_ODD: 'Even / Odd',
    DIFFERS: 'Differs',
    MATCHES: 'Matches',
};

export const getDigitStats = (digits: number[], window_size = ANALYZER_WINDOW_SIZE): TDigitStats => {
    const recent = digits.slice(-window_size);
    const total = recent.length || 1;
    const counts = Array(10).fill(0);
    recent.forEach(d => counts[d]++);
    const pct = counts.map(c => (c / total) * 100);
    const even_pct = (recent.filter(d => d % 2 === 0).length / total) * 100;

    return {
        counts,
        pct,
        even_pct: recent.length ? even_pct : 0,
        odd_pct: recent.length ? 100 - even_pct : 0,
        low_0_to_3_pct: pct[0] + pct[1] + pct[2] + pct[3],
        low_0_to_2_pct: pct[0] + pct[1] + pct[2],
    };
};

/**
 * @param ticks - Last-digits (0-9), oldest to newest. Needs at least 40 entries.
 */
export const analyzeMarket = (ticks: number[] | null | undefined): TMarketSignal => {
    const windowSize = ANALYZER_WINDOW_SIZE;
    if (!ticks || ticks.length < windowSize) {
        return { ready: false, reason: `Collecting ticks: ${ticks ? ticks.length : 0}/${windowSize}` };
    }

    const recent = ticks.slice(-windowSize);
    const { pct, even_pct: evenPct, odd_pct: oddPct, low_0_to_3_pct: low0to3, low_0_to_2_pct: low0to2 } =
        getDigitStats(recent, windowSize);
    const last1 = recent[recent.length - 1];
    const last2 = recent[recent.length - 2];

    // --- 1. OVER / UNDER DYNAMIC ANALYSIS ---
    // Over 3: digits 0-3 combined < 30% AND digit 3 is not spiking (<= 10%)
    if (low0to3 < 30 && pct[3] <= 10 && last1 <= 3 && last2 <= 3) {
        return {
            ready: true,
            strategy: 'OVER_UNDER',
            contract: 'DIGITOVER',
            prediction: 3,
            reason: `Over 3 Optimal: 0-3 at ${low0to3.toFixed(1)}%, Digit 3 safe (${pct[3].toFixed(1)}%), 2 consecutive low triggers (${last2}, ${last1}).`,
        };
    }

    // Over 2: digits 0-2 combined < 20% AND each <= 7.5% (protects against digit 3 spikes)
    if (low0to2 < 20 && pct[0] <= 7.5 && pct[1] <= 7.5 && pct[2] <= 7.5 && last1 <= 2 && last2 <= 2) {
        return {
            ready: true,
            strategy: 'OVER_UNDER',
            contract: 'DIGITOVER',
            prediction: 2,
            reason: `Over 2 Optimal: 0-2 at ${low0to2.toFixed(1)}%, Digit 3 spiking (${pct[3].toFixed(1)}%), 2 consecutive triggers (${last2}, ${last1}).`,
        };
    }

    // --- 2. EVEN / ODD PARITY EXHAUSTION ---
    const last5 = recent.slice(-5);

    if (evenPct >= 65 && last5.every(d => d % 2 === 0)) {
        return {
            ready: true,
            strategy: 'EVEN_ODD',
            contract: 'DIGITODD',
            prediction: null,
            reason: `Odd Reversion: Even exhausted at ${evenPct.toFixed(1)}% with 5 consecutive Even ticks.`,
        };
    }

    if (oddPct >= 65 && last5.every(d => d % 2 !== 0)) {
        return {
            ready: true,
            strategy: 'EVEN_ODD',
            contract: 'DIGITEVEN',
            prediction: null,
            reason: `Even Reversion: Odd exhausted at ${oddPct.toFixed(1)}% with 5 consecutive Odd ticks.`,
        };
    }

    // --- 3. DIFFERS SAFE BARRIER ANALYSIS ---
    // Stable cold digit (5%-7.5%), avoiding 0% catch-up traps and hot digits.
    // Trigger: appeared 1 tick ago and did NOT repeat on the newest tick.
    for (let digit = 0; digit <= 9; digit++) {
        if (pct[digit] >= 5.0 && pct[digit] <= 7.5 && last2 === digit && last1 !== digit) {
            return {
                ready: true,
                strategy: 'DIFFERS',
                contract: 'DIGITDIFF',
                prediction: digit,
                reason: `Differs Safe Zone: Digit ${digit} at ${pct[digit].toFixed(1)}% cooled off after appearing 1 tick ago.`,
            };
        }
    }

    // --- 4. MATCHES HOT-CLUSTER SNIPER ---
    // Hyper-active digit >= 20% that appeared 1 tick ago and paused on the newest tick.
    for (let digit = 0; digit <= 9; digit++) {
        if (pct[digit] >= 20.0 && last2 === digit && last1 !== digit) {
            return {
                ready: true,
                strategy: 'MATCHES',
                contract: 'DIGITMATCH',
                prediction: digit,
                reason: `Matches Sniper: Digit ${digit} clustering at ${pct[digit].toFixed(1)}% with active bounce rhythm.`,
            };
        }
    }

    return { ready: false, reason: 'Scanning market... No optimal statistical setup yet.' };
};

export default analyzeMarket;
