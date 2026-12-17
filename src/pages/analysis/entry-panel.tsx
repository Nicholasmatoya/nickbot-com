import classNames from 'classnames';
import { localize } from '@deriv-com/translations';
import { TEntryAnalysis } from '@/utils/digit-entry-analyzer';

const STATUS_LABELS = {
    COLLECTING: 'Collecting ticks',
    ENTER: 'Enter now',
    GOOD: 'Market good — wait',
    WAIT: 'Not good',
} as const;

type TEntryPanelProps = {
    analysis: TEntryAnalysis;
    target: string;
    suggestion: string | null;
};

const EntryPanel = ({ analysis, target, suggestion }: TEntryPanelProps) => (
    <section
        className={classNames('analysis__entry', `analysis__entry--${analysis.status.toLowerCase()}`)}
        aria-live='polite'
    >
        <div className='analysis__entry-head'>
            <div>
                <span className='analysis__entry-status'>{localize(STATUS_LABELS[analysis.status])}</span>
                <p className='analysis__entry-target'>{target}</p>
            </div>
            <div className='analysis__entry-score' aria-label={localize('Setup score')}>
                <span className='analysis__entry-score-value'>{analysis.score}</span>
                <span className='analysis__entry-score-unit'>/100</span>
            </div>
        </div>
        <p className='analysis__entry-message'>{analysis.message}</p>
        {analysis.checks.length > 0 && (
            <ul className='analysis__checks'>
                {analysis.checks.map(check => (
                    <li
                        key={check.label}
                        className={classNames('analysis__check', {
                            'analysis__check--pass': check.pass,
                            'analysis__check--optional': !check.required,
                        })}
                    >
                        <span className='analysis__check-mark' aria-hidden='true'>
                            {check.pass ? '✓' : '×'}
                        </span>
                        <span className='sr-only'>{check.pass ? localize('Passed') : localize('Not met')}: </span>
                        <span>{check.label}</span>
                        {!check.required && <span className='analysis__check-tag'>{localize('bonus')}</span>}
                    </li>
                ))}
            </ul>
        )}
        {suggestion && <p className='analysis__entry-suggestion'>{suggestion}</p>}
    </section>
);

export default EntryPanel;
