import { useEffect, useState } from 'react';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

const MAX_DIGITS = 1000;
const HISTORY_COUNT = 1000;

type TDigitStreamState = {
    digits: number[];
    last_quote: string;
    error: string;
};

const toFixedQuote = (price: number | string, pip_size: number) => Number(price).toFixed(pip_size);
const toLastDigit = (quote: string) => Number(quote.slice(-1));

export const useDigitStream = (symbol: string, connection_status: CONNECTION_STATUS) => {
    const [state, setState] = useState<TDigitStreamState>({ digits: [], last_quote: '', error: '' });

    useEffect(() => {
        // api_base.api is typed loosely (send returns void) but resolves to a promise at runtime.
        const api = api_base.api as any;
        if (connection_status !== CONNECTION_STATUS.OPENED || !api) return;

        let is_cancelled = false;
        let subscription_id: string | undefined;
        let pip_size = 2;
        let last_epoch = 0;

        setState({ digits: [], last_quote: '', error: '' });

        const message_subscription = api.onMessage().subscribe(({ data }: { data: any }) => {
            if (is_cancelled || data?.msg_type !== 'tick' || data.tick?.symbol !== symbol) return;
            const { epoch, quote } = data.tick;
            if (epoch <= last_epoch) return;
            last_epoch = epoch;
            pip_size = data.tick.pip_size ?? pip_size;
            const fixed_quote = toFixedQuote(quote, pip_size);
            setState(prev => ({
                ...prev,
                digits: [...prev.digits, toLastDigit(fixed_quote)].slice(-MAX_DIGITS),
                last_quote: fixed_quote,
            }));
        });

        api.send({
            ticks_history: symbol,
            count: HISTORY_COUNT,
            end: 'latest',
            style: 'ticks',
            subscribe: 1,
        })
            .then((response: any) => {
                subscription_id = response?.subscription?.id;
                if (is_cancelled) {
                    if (subscription_id) api.send({ forget: subscription_id }).catch(() => {});
                    return;
                }
                pip_size = response?.pip_size ?? pip_size;
                const prices: number[] = response?.history?.prices ?? [];
                const times: number[] = response?.history?.times ?? [];
                last_epoch = Math.max(last_epoch, times[times.length - 1] ?? 0);
                const quotes = prices.map(price => toFixedQuote(price, pip_size));
                setState(prev => ({
                    error: '',
                    digits: [...quotes.map(toLastDigit), ...prev.digits].slice(-MAX_DIGITS),
                    last_quote: prev.last_quote || quotes[quotes.length - 1] || '',
                }));
            })
            .catch((e: any) => {
                if (is_cancelled) return;
                setState(prev => ({
                    ...prev,
                    error: e?.error?.message || e?.message || 'Unable to subscribe to ticks for this market.',
                }));
            });

        return () => {
            is_cancelled = true;
            message_subscription.unsubscribe();
            if (subscription_id) api.send({ forget: subscription_id }).catch(() => {});
        };
    }, [symbol, connection_status]);

    return state;
};
