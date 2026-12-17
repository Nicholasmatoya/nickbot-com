import classNames from 'classnames';
import { localize } from '@deriv-com/translations';
import { ANALYZER_WINDOW_SIZE, TDigitStats } from '@/utils/market-analyzer';

type TDigitDistributionProps = {
    stats: TDigitStats;
    recent_digits: number[];
    highlighted_digit: number | null;
};

const MAX_BAR_PCT = 25;

const DigitDistribution = ({ stats, recent_digits, highlighted_digit }: TDigitDistributionProps) => {
    const last_digit = recent_digits[recent_digits.length - 1];
    const max_pct = Math.max(...stats.pct);
    const min_pct = Math.min(...stats.pct);

    return (
        <section className='analysis__panel' aria-labelledby='analysis-distribution-title'>
            <header className='analysis__panel-header'>
                <h2 id='analysis-distribution-title' className='analysis__panel-title'>
                    {localize('Digit distribution')}
                </h2>
                <span className='analysis__panel-meta'>
                    {localize('Last {{count}} ticks', { count: ANALYZER_WINDOW_SIZE })}
                </span>
            </header>

            <ul className='analysis__digits'>
                {stats.pct.map((value, digit) => (
                    <li
                        key={digit}
                        className={classNames('analysis__digit', {
                            'analysis__digit--current': digit === last_digit,
                            'analysis__digit--target': digit === highlighted_digit,
                            'analysis__digit--hot': recent_digits.length > 0 && value === max_pct,
                            'analysis__digit--cold': recent_digits.length > 0 && value === min_pct,
                        })}
                    >
                        <span className='analysis__digit-bar' aria-hidden='true'>
                            <span
                                className='analysis__digit-fill'
                                style={{ height: `${Math.min(100, (value / MAX_BAR_PCT) * 100)}%` }}
                            />
                        </span>
                        <span className='analysis__digit-value'>{digit}</span>
                        <span className='analysis__digit-pct'>{value.toFixed(1)}%</span>
                    </li>
                ))}
            </ul>

            <dl className='analysis__aggregates'>
                <div className='analysis__aggregate'>
                    <dt>{localize('Even')}</dt>
                    <dd>{stats.even_pct.toFixed(1)}%</dd>
                </div>
                <div className='analysis__aggregate'>
                    <dt>{localize('Odd')}</dt>
                    <dd>{stats.odd_pct.toFixed(1)}%</dd>
                </div>
                <div className='analysis__aggregate'>
                    <dt>{localize('Digits 0-2')}</dt>
                    <dd>{stats.low_0_to_2_pct.toFixed(1)}%</dd>
                </div>
                <div className='analysis__aggregate'>
                    <dt>{localize('Digits 0-3')}</dt>
                    <dd>{stats.low_0_to_3_pct.toFixed(1)}%</dd>
                </div>
            </dl>

            <div className='analysis__stream'>
                <h3 className='analysis__stream-title'>{localize('Recent digits (newest last)')}</h3>
                <ol className='analysis__stream-list'>
                    {recent_digits.map((digit, index) => (
                        <li
                            key={`${index}-${digit}`}
                            className={classNames('analysis__stream-digit', {
                                'analysis__stream-digit--even': digit % 2 === 0,
                                'analysis__stream-digit--odd': digit % 2 !== 0,
                                'analysis__stream-digit--latest': index === recent_digits.length - 1,
                            })}
                        >
                            {digit}
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
};

export default DigitDistribution;
