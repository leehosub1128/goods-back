import { expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { casePlates, isStudioPhoto, phoneOptionLabel, phonePackshot } from './phonePackshots';
import retailItems from '../../scripts/retail-products.json';
import { resolveImageUrl } from '../api/designApi';
import { isUpcoming } from '../utils/retailStatus';

it('serves all 64 collection photos from the storefront without treating accessories as phone cases', () => {
    const folder = '/images/studio-drop1/';
    const names = readdirSync('public' + folder);
    expect(names.sort()).toEqual(Array.from({length:64}, (_, i) => 'item-' + String(i+1).padStart(2,'0') + '.jpg'));
    const binaries = names.map(name => {
        const url = folder + name;
        expect(resolveImageUrl(url)).toBe(url);
        expect(phonePackshot({ thumbnailUrl: url })).toBeNull();
        expect(isUpcoming({ status: 'SOLD_OUT', hashtags: '#쇼케이스 #출시예정', thumbnailUrl: url })).toBe(true);
        const photo = readFileSync('public' + url);
        expect(photo.subarray(0,2).toString('hex')).toBe('ffd8');
        return photo.toString('base64');
    });
    expect(new Set(binaries).size).toBe(64);
    expect(isStudioPhoto(folder + 'item-65.jpg')).toBe(false);
});

it('ships 24 distinct shop photos, six camera plates and recognises only owned catalogue images', () => {
    const paths = readdirSync('public/images/studio-shots').map(name=>'/images/studio-shots/'+name);
    expect(paths).toHaveLength(24);
    expect(paths.filter(src=>phonePackshot({ thumbnailUrl:src }))).toHaveLength(8);
    expect(retailItems.filter(item=>phonePackshot(item))).toHaveLength(19);
    expect(casePlates.length).toBeGreaterThanOrEqual(25);
    expect(new Set(casePlates.map(p => p.id)).size).toBe(casePlates.length);
    for (const src of paths) {
        expect(isStudioPhoto(src)).toBe(true);
        expect(resolveImageUrl(src)).toBe(src + '?release=a7142e9');
        expect(resolveImageUrl(resolveImageUrl(src))).toBe(resolveImageUrl(src));
    }
    const files=[...paths, ...new Set(casePlates.map(p=>'/images/case-models/'+p.photo+'.jpg'))].map(src=>readFileSync('public'+src));
    expect(new Set(files.map(b=>b.toString('base64'))).size).toBe(30);
    expect(files.every(b=>b[0]===255 && b[1]===216 && b.length>2000)).toBe(true);
    expect(phonePackshot({name:'커스텀 폰케이스',thumbnailUrl:'/upload/another-seller.jpg'})).toBeNull();
    expect(phoneOptionLabel('{"type":"phone-case","model":"iphone-16"}')).toBe('iPhone 16');
    expect(phoneOptionLabel('기존 옵션')).toBe('');
});
