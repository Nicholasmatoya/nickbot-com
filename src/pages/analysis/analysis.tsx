import { useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';
import { localize } from '@deriv-com/translations';
import { useApiBase } from '@/hooks/useApiBase';
import {
    analyzeEntry,
    clampPrediction,
    ENTRY_MODE_LABELS,
    getDigitSnapshot,
    getPredictionRange,
    isDigitMode,
    suggestPrediction,
    TEntryMode,
} from '@/utils/digit-entry-analyzer';
import DigitCircles from './digit-circles';
import EntryPanel from './entry-panel';
import { useDigitStream } from './use-digit-stream';
import './analysis.scss';

const SYMBOLS = [
    { value: 'R_10', label: 'Volatility 10 Index' },
    { value: 'R_25', label: 'Volatility 25 Index' },
    { value: 'R_50', label: 'Volatility 50 Index' },
    { value: 'R_75', label: 'Volatility 75 Index' },
    { value: 'R_100', label: 'Volatility 100 Index' },
    { value: '1HZ10V', label: 'Volatility 10 (1s) Index' },
    { value: '1HZ15V', label: 'Volatility 15 (1s) Index' },
    { value: '1HZ25V', label: 'Volatility 25 (1s) Index' },
    { value: '1HZ30V', label: 'Volatility 30 (1s) Index' },
    { value: '1HZ50V', label: 'Volatility 50 (1s) Index' },
    { value: '1HZ75V', label: 'Volatility 75 (1s) Index' },
    { value: '1HZ90V', label: 'Volatility 90 (1s) Index' },
    { value: '1HZ100V', label: 'Volatility 100 (1s) Index' },
];

const WINDOW_SIZES = [50, 100, 200, 500, 1000];

const MODE_GROUPS: { label: string; modes: [TEntryMode, TEntryMode] }[] = [
    { label: 'Over / Under', modes: ['OVER', 'UNDER'] },
    { label: 'Matches / Differs', modes: ['MATCHES', 'DIFFERS'] },
    { label: 'Even / Odd', modes: ['EVEN', 'ODD'] },
];

const MAX_HISTORY = 8;
const RECENT_COUNT = 20;

type TLogItem = { id: number; time: string; label: string };

const Analysis = () => {
    const { connectionStatus } = useApiBase();
    const [symbol, setSymbol] = useState(SYMBOLS[0].value);
    const [window_size, setWindowSize] = useState(100);
    const [mode, setMode] = useState<TEntryMode>('OVER');
    const [prediction, setPrediction] = useState(2);
    const [log, setLog] = useState<TLogItem[]>([]);
    const was_entering = useRef(false);

    const { digits, last_quote, error } = useDigitStream(symbol, connectionStatus);

    const digit_mode = isDigitMode(mode);
    const active_prediction = clampPrediction(mode, prediction);
    const [min_digit, max_digit] = getPredictionRange(mode);

    const snapshot = useMemo(() => getDigitSnapshot(digits, window_size), [digits, window_size]);
    const analysis = useMemo(
        () => analyzeEntry(digits, mode, active_prediction, window_size),
        [digits, mode, active_prediction, window_size]
    );
    const suggestion = useMemo(() => suggestPrediction(digits, mode, window_size), [digits, mode, window_size]);
    const recent_digits = digits.slice(-RECENT_COUNT);

    const target = `${ENTRY_MODE_LABELS[mode]}${digit_mode ? ` ${active_prediction}` : ''}`;
    const suggestion_text =
        suggestion && suggestion.prediction !== active_prediction && suggestion.analysis.score > analysis.score
            ? localize('Stronger setup right now: {{target}} (score {{score}}).', {
                  target: `${ENTRY_MODE_LABELS[mode]} ${suggestion.prediction}`,
                  score: suggestion.analysis.score,
              })
            : null;

    useEffect(() => {
        const entering = analysis.status === 'ENTER';
        if (entering && !was_entering.current) {
            setLog(prev =>
                [{ id: Date.now(), time: new Date().toLocaleTimeString(), label: target }, ...prev].slice(
                    0,
                    MAX_HISTORY
                )
            );
        }
        was_entering.current = entering;
    }, [analysis.status, target]);

    useEffect(() => {
        setLog([]);
        was_entering.current = false;
    }, [symbol, mode, active_prediction]);

    const selectDigit = (digit: number) => {
        if (!digit_mode || digit < min_digit || digit > max_digit) return;
        setPrediction(digit);
    };

    return (
        <div className='analysis'>
            <header className='analysis__header'>
                <h1 className='analysis__title'>{localize('Digit Analysis')}</h1>
                <div className='analysis__controls'>
                    <label className='analysis__field'>
                        <span className='analysis__field-label'>{localize('Market')}</span>
                        <select className='analysis__select' value={symbol} onChange={e => setSymbol(e.target.value)}>
                            {SYMBOLS.map(item => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className='analysis__field analysis__field--small'>
                        <span className='analysis__field-label'>{localize('Ticks')}</span>
                        <select
                            className='analysis__select'
                            value={window_size}
                            onChange={e => setWindowSize(Number(e.target.value))}
                        >
                            {WINDOW_SIZES.map(size => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className='analysis__quote'>
                        <span className='analysis__field-label'>{localize('Price')}</span>
                        <span className='analysis__quote-value'>{last_quote || '—'}</span>
                    </div>
                </div>
            </header>

            {error && (
                <p className='analysis__error' role='alert'>
                    {error}
                </p>
            )}

            <div className='analysis__modes' role='group' aria-label={localize('Contract type')}>
                {MODE_GROUPS.map(group => (
                    <div key={group.label} className='analysis__mode-group'>
                        <span className='analysis__field-label'>{localize(group.label)}</span>
                        <div className='analysis__segmented'>
                            {group.modes.map(item => (
                                <button
                                    key={item}
                                    type='button'
                                    className={classNames('analysis__segment', {
                                        'analysis__segment--active': mode === item,
                                    })}
                                    aria-pressed={mode === item}
                                    onClick={() => setMode(item)}
                                >
                                    {localize(ENTRY_MODE_LABELS[item])}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {digit_mode && (
                <div className='analysis__prediction'>
                    <span className='analysis__field-label' id='prediction-label'>
                        {localize('Prediction digit')}
                    </span>
                    <div className='analysis__prediction-row' role='group' aria-labelledby='prediction-label'>
                        {Array.from({ length: 10 }, (_, d) => d).map(d => (
                            <button
                                key={d}
                                type='button'
                                className={classNames('analysis__pick', {
                                    'analysis__pick--active': d === active_prediction,
                                })}
                                disabled={d < min_digit || d > max_digit}
                                aria-pressed={d === active_prediction}
                                onClick={() => selectDigit(d)}
                            >
                                {d}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <section className='analysis__panel' aria-labelledby='circles-title'>
                <header className='analysis__panel-header'>
                    <h2 id='circles-title' className='analysis__panel-title'>
                        {localize('Digits 0–9')}
                    </h2>
                    <span className='analysis__panel-meta'>
                        {localize('Last {{count}} ticks', { count: snapshot.total })}
                    </span>
                </header>
                <DigitCircles
                    snapshot={snapshot}
                    mode={mode}
                    prediction={digit_mode ? active_prediction : null}
                    onSelect={digit_mode ? selectDigit : undefined}
                />
                <div className='analysis__parity'>
                    <span>
                        {localize('Even')} <strong>{snapshot.even_pct.toFixed(1)}%</strong>
                    </span>
                    <span className='analysis__parity-bar' aria-hidden='true'>
                        <span style={{ width: `${snapshot.even_pct}%` }} />
                    </span>
                    <span>
                        {localize('Odd')} <strong>{snapshot.odd_pct.toFixed(1)}%</strong>
                    </span>
                </div>
            </section>

            <EntryPanel analysis={analysis} target={target} suggestion={suggestion_text} />

            <section className='analysis__panel' aria-labelledby='recent-title'>
                <header className='analysis__panel-header'>
                    <h2 id='recent-title' className='analysis__panel-title'>
                        {localize('Recent digits')}
                    </h2>
                    <span className='analysis__panel-meta'>{localize('Newest last')}</span>
                </header>
                <ol className='analysis__recent'>
                    {recent_digits.map((d, i) => (
                        <li
                            key={`${digits.length - recent_digits.length + i}`}
                            className={classNames('analysis__recent-digit', {
                                'analysis__recent-digit--latest': i === recent_digits.length - 1,
                            })}
                        >
                            {d}
                        </li>
                    ))}
                </ol>
            </section>

            <section className='analysis__panel' aria-labelledby='log-title'>
                <header className='analysis__panel-header'>
                    <h2 id='log-title' className='analysis__panel-title'>
                        {localize('Entry log')}
                    </h2>
                    <span className='analysis__panel-meta'>
                        {localize('{{count}} ticks collected', { count: digits.length })}
                    </span>
                </header>
                {log.length ? (
                    <ul className='analysis__history'>
                        {log.map(item => (
                            <li key={item.id} className='analysis__history-item'>
                                <span className='analysis__history-time'>{item.time}</span>
                                <span className='analysis__history-label'>{item.label}</span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className='analysis__empty'>{localize('Entry signals for your setup will appear here.')}</p>
                )}
            </section>

            <p className='analysis__hint'>
                {localize(
                    'Use the "Digit entry signal" block (Tick and candle analysis) in Bot Builder to trade this setup automatically.'
                )}
            </p>
        </div>
    );
};

export default Analysis;
