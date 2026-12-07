const keyFor = (memberId, orderId) => `goodspang:checkout:${memberId}:${orderId ?? 'selection'}`;

export function readCartSelection(memberId, orderId) {
    try {
        const ids = JSON.parse(sessionStorage.getItem(keyFor(memberId, orderId)));
        return Array.isArray(ids) ? [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))] : [];
    } catch {
        return [];
    }
}

export function storeCartSelection(memberId, ids, orderId) {
    try {
        sessionStorage.setItem(keyFor(memberId, orderId), JSON.stringify(ids));
        return true;
    } catch {
        return false;
    }
}

// Consume only the order being confirmed, never the user's current cart selection.
export function takeOrderSelection(memberId, orderId) {
    if (!memberId || !orderId) return [];
    const ids = readCartSelection(memberId, orderId);
    try {
        sessionStorage.removeItem(keyFor(memberId, orderId));
        return ids;
    } catch {
        return [];
    }
}

export const cartShippingFee = (subtotal, itemCount) => itemCount && subtotal < 30000 ? 3000 : 0;
