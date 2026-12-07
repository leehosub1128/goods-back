import { beforeEach, expect, test } from 'vitest';
import { addDemoItem, completeDemoOrder, setDemoQuantity, readDemoOrders, readDemoCart } from './demoCart';

const product = { name: '슬림 케이스', salePrice: 14900, thumbnailUrl: '/images/retail/gp26-phonecase-02.svg' };
beforeEach(() => localStorage.clear());

test('digital-only checkout has one copy per design and no shipping', async()=>{
    const design={productId:'gp-character-book-owl',characterSlug:'book-owl',name:'책벌레 부엉이',salePrice:1900};
    addDemoItem(7,design,'',1); addDemoItem(7,design,'',1);
    const order=await completeDemoOrder(7,'digital',readDemoCart(7),'카드');
    expect(order).toMatchObject({total:1900,shipping:0,items:[{quantity:1,digital:true}]});
    expect(readDemoOrders(8)).toEqual([]);
});

test('merges the same SKU and model from catalogue and live detail but keeps different models apart', () => {
    addDemoItem(7, { ...product, sku: 'gp26-phonecase-02' }, 'iphone-16', 2);
    const live = { ...product, productId: 23, thumbnailUrl: product.thumbnailUrl + '?v=packshot1' };
    addDemoItem(7, live, 'iphone-16', 1);
    addDemoItem(7, live, 'galaxy-s24', 1);
    expect(readDemoCart(7)).toMatchObject([{ model: 'iphone-16', quantity: 3 }, { model: 'galaxy-s24', quantity: 1 }]);
    expect(() => addDemoItem(7, live, 'iphone-16', 97)).toThrow();
    expect(readDemoCart(7)[0].quantity).toBe(3);
});

test('only consumes selected items once and refuses a stale or foreign selection', async () => {
    addDemoItem(7, product, 'iphone-16', 2);
    addDemoItem(7, product, 'galaxy-s24', 1);
    const [first, second] = readDemoCart(7);
    await expect(completeDemoOrder(8, 'ref', [first])).rejects.toThrow();
    setDemoQuantity(7, first.key, 1);
    await expect(completeDemoOrder(7, 'stale', [first])).rejects.toThrow();
    const [a,b] = await Promise.all([completeDemoOrder(7, 'ref', [second]), completeDemoOrder(7, 'ref', [second])]);
    expect(a).toEqual(b);
    expect(readDemoOrders(7)).toEqual([a]);
    expect(readDemoOrders(8)).toEqual([]);
    expect(readDemoCart(7)).toMatchObject([{ model: 'iphone-16', quantity: 1 }]);
});
