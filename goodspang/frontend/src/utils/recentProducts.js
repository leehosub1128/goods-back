const STORAGE_KEY = 'goodsboys-recent-products';
const MAX_ITEMS = 8;

export const getRecentProductIds = () => {
    try {
        const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
    } catch {
        return [];
    }
};

export const recordRecentProduct = (productId) => {
    if (!productId) return;
    const recentIds = getRecentProductIds().filter((id) => id !== String(productId));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([String(productId), ...recentIds].slice(0, MAX_ITEMS))); }
    catch { /* Browsing a product does not require writable history. */ }
};
