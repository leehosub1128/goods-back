import { isRetailImage } from './retailStatus';
import { cartShippingFee } from './checkoutCart';

const storageKey = memberId => 'goodspang:demo-cart:' + memberId;
export const maxDemoQuantity = 99;

function readStore(memberId) {
    if (!memberId) return { rows: [], orders: [] };
    const saved = JSON.parse(localStorage.getItem(storageKey(memberId)) || '[]');
    const rows = Array.isArray(saved) ? saved : saved.rows;
    return { rows: rows.filter(row => row && typeof row.key === 'string' && typeof row.name === 'string'
        && Number.isInteger(row.quantity) && row.quantity > 0 && row.quantity <= maxDemoQuantity
        && Number.isSafeInteger(row.price) && row.price >= 0), orders: Array.isArray(saved.orders) ? saved.orders : [],
        imported: Array.isArray(saved.imported) ? saved.imported : [] };
}
export function readDemoCart(memberId) {
    try { return readStore(memberId).rows; } catch { return []; }
}
export function demoOrderStorageSnapshot(memberId) {
    try { return memberId ? localStorage.getItem(storageKey(memberId)) : null; } catch { return null; }
}
export function demoOrdersFromSnapshot(snapshot) {
    try {
        const orders = JSON.parse(snapshot)?.orders;
        return Array.isArray(orders) ? orders : [];
    } catch { return []; }
}
export function readDemoOrders(memberId) {
    return demoOrdersFromSnapshot(demoOrderStorageSnapshot(memberId));
}
export function subscribeDemoOrders(memberId, listener) {
    const key = storageKey(memberId);
    const onStorage = event => {
        if (event.key === key || event.key === null) listener();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
}
export function demoTotals(rows) {
    const subtotal = rows.reduce((sum, row) => sum + row.price * row.quantity, 0);
    const physical = rows.filter(row => !row.digital);
    const shipping = cartShippingFee(physical.reduce((sum,row)=>sum+row.price*row.quantity,0), physical.length);
    return { subtotal, shipping, total: subtotal + shipping };
}
export async function completeDemoOrder(memberId, id, selection, method='카드') {
    if (!memberId || !id || !['카드','간편결제','토스 테스트 결제'].includes(method)) throw new Error('주문 정보를 확인해 주세요.');
    const commit = () => {
        const store = readStore(memberId);
        const existing = store.orders.find(o => o.id === id);
        if (existing) return existing;
        const chosen = store.rows.filter(row => selection?.some(s => s.key === row.key && s.quantity === row.quantity && s.price === row.price));
        if (!chosen.length || chosen.length !== selection?.length) throw new Error('장바구니가 변경되었습니다. 다시 선택해 주세요.');
        const order = { id, method, orderedAt: new Date().toISOString(), items: chosen, ...demoTotals(chosen) };
        // A single write records the receipt and consumes only its selected cart lines.
        const key = storageKey(memberId);
        localStorage.setItem(key, JSON.stringify({
            ...store, rows: store.rows.filter(row => !chosen.includes(row)), orders: [order, ...store.orders],
        }));
        window.dispatchEvent(new StorageEvent('storage', { key }));
        return order;
    };
    return navigator.locks ? navigator.locks.request(storageKey(memberId), commit) : commit();
}

export function setDemoQuantity(memberId, key, quantity) {
    if (!memberId || !Number.isInteger(quantity) || quantity < 0 || quantity > maxDemoQuantity) throw new Error('수량을 확인해 주세요.');
    const store = readStore(memberId);
    const rows = store.rows.map(row => row.key === key ? { ...row, quantity: row.digital ? Math.min(1,quantity) : quantity } : row).filter(row => row.quantity);
    localStorage.setItem(storageKey(memberId), JSON.stringify({ ...store, rows }));
    return rows;
}

export function addDemoItem(memberId, product, model, quantity) {
    if (!memberId || !Number.isInteger(quantity) || quantity < 1 || quantity > maxDemoQuantity) throw new Error('회원 또는 수량 정보를 확인해 주세요.');
    const sku = isRetailImage(product.thumbnailUrl) ? product.thumbnailUrl.split('/').pop().split('.')[0] : product.productId;
    const key = JSON.stringify([sku, model || '']);
    const store = readStore(memberId), { rows } = store;
    const existing = rows.find(row => row.key === key);
    if (existing) return setDemoQuantity(memberId, key, existing.digital ? 1 : existing.quantity + quantity);
    if (!Number.isSafeInteger(Number(product.salePrice)) || Number(product.salePrice)<0) throw new Error('상품 가격을 확인해 주세요.');
    const digital = Boolean(product.characterSlug || product.categoryName === '디자인');
    rows.push({ key, name: product.name, image: product.thumbnailUrl, price: Number(product.salePrice), model,
        quantity: digital ? 1 : quantity, digital, characterSlug: product.characterSlug, productId: product.productId });
    localStorage.setItem(storageKey(memberId), JSON.stringify(store));
    return rows;
}

// Copy pre-switch cart lines once; a simulation never edits the member's server cart.
export function importCartRows(memberId, items, products) {
    if (!memberId || !items.length) return readDemoCart(memberId);
    const store = readStore(memberId);
    let changed = false;
    for (const item of items) {
        const key = 'cart:' + item.cartItemId;
        if (store.imported.includes(key)) continue;
        const product = products.find(p => String(p.productId) === String(item.productId));
        const price = Number(item.unitPrice), quantity = Number(item.quantity);
        if (!Number.isSafeInteger(price) || price < 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > maxDemoQuantity) continue;
        let model;
        try { model = JSON.parse(item.optionSummaryJson)?.model; } catch { /* Older cart lines have no model. */ }
        const digital = product?.categoryName === '디자인';
        store.rows.push({key, productId:item.productId, name:product?.name || '상품 #'+item.productId,
            price, quantity:digital ? 1 : quantity, model, digital, image:product?.thumbnailUrl || ''});
        store.imported.push(key); changed = true;
    }
    if (changed) localStorage.setItem(storageKey(memberId), JSON.stringify(store));
    return store.rows;
}
