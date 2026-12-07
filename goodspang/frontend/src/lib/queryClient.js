import { QueryClient } from '@tanstack/react-query';

export function readRetryDelay(attempt, error) {
    if (error?.response?.status === 429) {
        const header = error.response.headers?.['retry-after'];
        const seconds = Number(header);
        return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 + 250 : 60_250;
    }
    return Math.min(1000 * 2 ** attempt, 30_000);
}

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 60 * 1000,
            gcTime: 10 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: (attempt, error) => attempt < 1 && (!error?.response?.status || error.response.status >= 500 ||
                (error.response.status === 429 && readRetryDelay(attempt, error) <= 120_250)),
            retryDelay: readRetryDelay,
        },
        mutations: {
            retry: 0,
        },
    },
});
