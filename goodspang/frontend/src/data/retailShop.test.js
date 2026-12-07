import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import retailItems from '../../scripts/retail-products.json';
import { isRetailImage, isUpcoming } from '../utils/retailStatus';
import { resolveImageUrl } from '../api/designApi';

describe('retail catalogue', () => {
    it('serves the three keycap product photos from the storefront', () => {
        for (const design of ['daisy', 'cherry', 'orbit']) {
            const url = '/images/retail/keycap-' + design + '.webp';
            expect(resolveImageUrl(url)).toBe(url + '?release=c02342f');
            expect(resolveImageUrl(resolveImageUrl(url))).toBe(resolveImageUrl(url));
            expect(readFileSync(resolve('public', url.slice(1))).toString('ascii', 8, 12)).toBe('WEBP');
        }
    });
    it('contains only the nine active physical goods departments', () => {
        const counts = new Map();
        for (const p of retailItems) {
            counts.set(p.category,(counts.get(p.category)||0)+1);
            expect(isRetailImage(p.thumbnailUrl)).toBe(true);
            expect(p.salePrice).toBeGreaterThan(0);
        }
        expect(counts.size).toBe(9);
        expect(counts.has('design')).toBe(false);
        expect(retailItems.some(p => /포스터|엽서/.test(p.name))).toBe(false);
        expect([...counts.values()].every(n => n>=15 && n<=20)).toBe(true);
        expect(new Set(retailItems.map(p=>p.name)).size).toBe(retailItems.length);
        expect(new Set(retailItems.map(p=>p.sku)).size).toBe(retailItems.length);
    });
    it('serves a distinct photographic mockup for every SKU and keeps apparel blank', () => {
        const shots = retailItems.map(p => {
            const svg = readFileSync(resolve('public', p.thumbnailUrl.slice(1).split('?')[0]), 'utf8');
            const jpeg = svg.match(/href='data:image\/jpeg;base64,([^']+)'/)?.[1];
            expect(jpeg).toMatch(/^\/9j\//);
            if (p.category === 'pants') {
                expect(p.name).toBe(p.colour + ' 무지 바지');
                expect(p.description).not.toMatch(/조거|스트링|시보리|와이드/);
            }
            if (p.category === 'tshirt') expect(p.name).toContain('무지');
            return jpeg;
        });
        expect(new Set(shots).size).toBe(156);
    });
    it('distinguishes legacy upcoming goods from ordinary sold-out stock', () => {
        const p = retailItems[0];
        expect(isUpcoming({...p,status:'SOLD_OUT'})).toBe(true);
        expect(isUpcoming({...p,status:'SALE'})).toBe(false);
        expect(isUpcoming({...p,status:'SOLD_OUT',hashtags:''})).toBe(false);
    });
});
