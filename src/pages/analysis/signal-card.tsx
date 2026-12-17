import classNames from 'classnames';
import { localize } from '@deriv-com/translations';
import { CONTRACT_LABELS, STRATEGY_LABELS, TMarketSignal } from '@/utils/market-analyzer';

type TSignalCardProps = {
    signal: TMarketSignal;
};

const SignalCard = ({ signal }: TSignalCardProps) => {
    return (
        <section
            className={classNames('analysis__signal', { 'analysis__signal--ready': signal.ready })}
            aria-live='polite'
            aria-label={localize('Current trading signal')}
        >
            <div className='analysis__signal-status'>
                <span className='analysis__signal-dot' aria-hidden='true' />
                {signal.ready ? localize('Signal found') : localize('Scanning')}
            </div>

            {signal.ready ? (
                <div className='analysis__signal-body'>
                    <p className='analysis__signal-strategy'>{STRATEGY_LABELS[signal.strategy]}</p>
                    <p className='analysis__signal-contract'>
                        {CONTRACT_LABELS[signal.contract]}
                        {signal.prediction !== null && (
                            <span className='analysis__signal-prediction'>{signal.prediction}</span>
                        )}
                    </p>
                    <code className='analysis__signal-code'>
                        {signal.contract}
                        {signal.prediction !== null ? ` / ${signal.prediction}` : ''}
                    </code>
                </div>
            ) : (
                <div className='analysis__signal-body'>
                    <p className='analysis__signal-contract analysis__signal-contract--idle'>
                        {localize('No setup')}
                    </p>
                </div>
            )}

            <p className='analysis__signal-reason'>{signal.reason}</p>
        </section>
    );
};

export default SignalCard;
