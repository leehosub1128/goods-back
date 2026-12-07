import { describe, expect, it } from 'vitest';
import { alphaBounds, canvasContentBounds, containedBounds } from './artworkBounds.js';

describe('artwork selection bounds', () => {
    it('excludes transparent padding including off-center artwork', () => {
        const data = new Uint8ClampedArray(8 * 6 * 4);
        for (let y = 1; y <= 3; y++) for (let x = 4; x <= 6; x++) data[(y * 8 + x) * 4 + 3] = 255;
        expect(alphaBounds(data, 8, 6)).toEqual({ left: 4, top: 1, width: 3, height: 3 });
    });
    it('returns null for empty artwork', () => {
        expect(alphaBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
    });
    it('unites visible canvas objects and clips the crop to the canvas', () => {
        const objects = [
            { getBoundingRect: () => ({ left: 10.4, top: 15.2, width: 30.1, height: 12.3 }) },
            { getBoundingRect: () => ({ left: 35, top: 20, width: 80, height: 50 }) },
            { visible: false, getBoundingRect: () => ({ left: 0, top: 0, width: 80, height: 80 }) },
        ];
        expect(canvasContentBounds(objects, 100, 60)).toEqual({ left: 10, top: 15, width: 90, height: 45 });
        expect(canvasContentBounds([], 100, 60)).toBeNull();
    });
    it('accounts for contain letterboxing without moving the original image', () => {
        expect(containedBounds({ left: 25, top: 10, width: 50, height: 30 }, 100, 50, 200, 200))
            .toEqual({ left: 50, top: 70, width: 100, height: 60 });
    });
});
