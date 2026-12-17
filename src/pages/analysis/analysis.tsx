import { useEffect, useMemo, useRef, useState } from 'react';
import { localize } from '@deriv-com/translations';
import { useApiBase } from '@/hooks/useApiBase';
import {
    analyzeMarket,
    ANALYZER_WINDOW_SIZE,
    CONTRACT_LABELS,
    getDigitStats,
    TMarketSignal,
} from '@/utils/market-analyzer';
import DigitDistribution from './digit-distribution';
import SignalCard from './signal-card';
import { useDigitStream } from './use-digit-stream';
import './analysis.scss';

const SYMBOLS = [
    { value: 'R_10', label: 'Volatility 10 Index' },
    { value: 'R_25', label: 'Volatility 25 Index' },
    { value: 'R_50', label: 'Volatility 50 Index' },
    { value: 'R_75', label: 'Volatility 75 Index' },
    { value: 'R_100', label: 'Volatility 100 Index' },
    { value: '1HZ10V', label: 'Volatility 10 (1s) Index' },
    { value: '1HZ25V', label: 'Volatility 25 (1s) Index' },
    { value: '1HZ50V', label: 'Volatility 50 (1s) Index' },
    { value: '1HZ75V', label: 'Volatility 75 (1s) Index' },
    { value: '1HZ100V', label: 'Volatility 100 (1s) Index' },
];

const MAX_HISTORY = 8;

type TSignalHistoryItem = {
    id: number;
    time: string;
    label: string;
    reason: string;
};

const getSignalKey = (signal: TMarketSignal) =>
    signal.ready ? `${signal.contract}:${signal.prediction ?? ''}` : '';

const Analysis = () => {
    const { connectionStatus } = useApiBase();
    const [symbol, setSymbol] = useState(SYMBOLS[0].value);
    const { digits, last_quote, error } = useDigitStream(symbol, connectionStatus);
    const [history, setHistory] = useState<TSignalHistoryItem[]>([]);
    const previous_signal_key = useRef('');

    const signal = useMemo(() => analyzeMarket(digits), [digits]);
    const stats = useMemo(() => getDigitStats(digits), [digits]);
    const recent_digits = useMemo(() => digits.slice(-ANALYZER_WINDOW_SIZE), [digits]);

    useEffect(() => {
        const key = getSignalKey(signal);
        if (key && key !== previous_signal_key.current && signal.ready) {
            setHistory(prev =>
                [
                    {
                        id: Date.now(),
                        time: new Date().toLocaleTimeString(),
                        label: `${CONTRACT_LABELS[signal.contract]}${signal.prediction !== null ? ` ${signal.prediction}` : ''}`,
                        reason: signal.reason,
                    },
                    ...prev,
                ].slice(0, MAX_HISTORY)
            );
        }
        previous_signal_key.current = key;
    }, [signal]);

    useEffect(() => {
        setHistory([]);
        previous_signal_key.current = '';
    }, [symbol]);

    return (
        <div className='analysis'>
            <header className='analysis__header'>
                <div className='analysis__heading'>
                    <h1 className='analysis__title'>{localize('Market Analyzer')}</h1>
                    <p className='analysis__subtitle'>
                        {localize('40-tick multi-strategy scan across Over/Under, Even/Odd, Differs and Matches.')}
                    </p>
                </div>
                <div className='analysis__controls'>
                    <label className='analysis__field'>
                        <span className='analysis__field-label'>{localize('Market')}</span>
                        <select
                            className='analysis__select'
                            value={symbol}
                            onChange={e => setSymbol(e.target.value)}
                        >
                            {SYMBOLS.map(item => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className='analysis__quote' aria-live='off'>
                        <span className='analysis__field-label'>{localize('Last quote')}</span>
                        <span className='analysis__quote-value'>{last_quote || '—'}</span>
                    </div>
                </div>
            </header>

            {error && (
                <p className='analysis__error' role='alert'>
                    {error}
                </p>
            )}

            <div className='analysis__grid'>
                <div className='analysis__column'>
                    <SignalCard signal={signal} />

                    <section className='analysis__panel' aria-labelledby='analysis-history-title'>
                        <header className='analysis__panel-header'>
                            <h2 id='analysis-history-title' className='analysis__panel-title'>
                                {localize('Signal log')}
                            </h2>
                            <span className='analysis__panel-meta'>
                                {localize('{{count}} ticks collected', { count: digits.length })}
                            </span>
                        </header>
                        {history.length ? (
                            <ul className='analysis__history'>
                                {history.map(item => (
                                    <li key={item.id} className='analysis__history-item'>
                                        <span className='analysis__history-time'>{item.time}</span>
                                        <span className='analysis__history-label'>{item.label}</span>
                                        <span className='analysis__history-reason'>{item.reason}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className='analysis__empty'>{localize('Signals will appear here as they trigger.')}</p>
                        )}
                    </section>

                    <p className='analysis__hint'>
                        {localize(
                            'Use the "Market analyzer signal" block (Tick and candle analysis) in Bot Builder to trade these signals automatically.'
                        )}
                    </p>
                </div>

                <DigitDistribution
                    stats={stats}
                    recent_digits={recent_digits}
                    highlighted_digit={signal.ready ? signal.prediction : null}
                />
            </div>
        </div>
    );
};

export default Analysis;
