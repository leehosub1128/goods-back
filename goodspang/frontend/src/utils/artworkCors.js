import { API_BASE_URL } from '../api/client';

export const artworkCors = src => {
    if (!src) return 'anonymous';
    const base = new URL(API_BASE_URL.replace(/\/$/, '') + '/orders/characters/', window.location.origin);
    try {
        const url = new URL(src, window.location.origin);
        return url.origin === base.origin && url.pathname.startsWith(base.pathname)
            && /^[a-z0-9-]+\/artwork$/.test(url.pathname.slice(base.pathname.length)) ? 'use-credentials' : 'anonymous';
    } catch { return 'anonymous'; }
};
