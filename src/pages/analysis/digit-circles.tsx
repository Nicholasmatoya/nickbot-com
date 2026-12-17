import classNames from 'classnames';
import { localize } from '@deriv-com/translations';
import { TDigitSnapshot, TEntryMode } from '@/utils/digit-entry-analyzer';

type TDigitCirclesProps = {
    snapshot: TDigitSnapshot;
    mode: TEntryMode;
    prediction: number | null;
    onSelect?: (digit: number) => void;
};

const isWinningDigit = (mode: TEntryMode, digit: number, prediction: number | null) => {
    if (mode === 'EVEN') return digit % 2 === 0;
    if (mode === 'ODD') return digit % 2 !== 0;
    if (prediction === null) return false;
    if (mode === 'OVER') return digit > prediction;
    if (mode === 'UNDER') return digit < prediction;
    if (mode === 'MATCHES') return digit === prediction;
    return digit !== prediction;
};

const DigitCircles = ({ snapshot, mode, prediction, onSelect }: TDigitCirclesProps) => {
    const has_data = snapshot.total > 0;

    return (
        <div className='analysis__circles-wrap'>
            <ul className='analysis__circles' aria-label={localize('Digit percentages')}>
                {snapshot.pct.map((value, digit) => {
                    const is_green = has_data && digit === snapshot.green;
                    const is_red = has_data && digit === snapshot.red;
                    const is_cursor = has_data && digit === snapshot.cursor;
                    const label = `${localize('Digit')} ${digit}: ${value.toFixed(1)}%${is_green ? `, ${localize('most frequent')}` : ''}${is_red ? `, ${localize('least frequent')}` : ''}${is_cursor ? `, ${localize('current tick')}` : ''}`;
                    return (
                        <li key={digit} className='analysis__circle-item'>
                            <button
                                type='button'
                                className={classNames('analysis__circle', {
                                    'analysis__circle--green': is_green,
                                    'analysis__circle--red': is_red && !is_green,
                                    'analysis__circle--selected': digit === prediction,
                                    'analysis__circle--win': isWinningDigit(mode, digit, prediction),
                                })}
                                onClick={() => onSelect?.(digit)}
                                disabled={!onSelect}
                                aria-label={label}
                                aria-pressed={digit === prediction}
                            >
                                <span className='analysis__circle-digit'>{digit}</span>
                                <span className='analysis__circle-pct'>{value.toFixed(1)}%</span>
                            </button>
                            <span
                                className={classNames('analysis__cursor', { 'analysis__cursor--active': is_cursor })}
                                aria-hidden='true'
                            />
                        </li>
                    );
                })}
            </ul>
            <ul className='analysis__legend'>
                <li>
                    <span className='analysis__legend-swatch analysis__legend-swatch--green' aria-hidden='true' />
                    {localize('Most frequent')}
                </li>
                <li>
                    <span className='analysis__legend-swatch analysis__legend-swatch--red' aria-hidden='true' />
                    {localize('Least frequent')}
                </li>
                <li>
                    <span className='analysis__legend-swatch analysis__legend-swatch--cursor' aria-hidden='true' />
                    {localize('Current tick')}
                </li>
                <li>
                    <span className='analysis__legend-swatch analysis__legend-swatch--win' aria-hidden='true' />
                    {localize('Winning digits')}
                </li>
            </ul>
        </div>
    );
};

export default DigitCircles;
