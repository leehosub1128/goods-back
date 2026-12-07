import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { characterDesigns } from './characterDesigns';
import { resolveImageUrl } from '../api/designApi';

it('ships small RGBA previews, not the full purchased artwork', () => {
    expect(characterDesigns.length).toBeGreaterThanOrEqual(22);
    expect(new Set(characterDesigns.map(item => item.aiDesignId)).size).toBe(characterDesigns.length);
    for (const item of characterDesigns) {
        expect(resolveImageUrl(item.previewImageUrl)).toBe(item.previewImageUrl);
        const data = readFileSync(resolve('public', item.previewImageUrl.slice(1)));
        expect(data.toString('ascii', 1, 4)).toBe('PNG');
        expect(data[25]).toBe(6); // PNG truecolour with alpha
        expect(Math.max(data.readUInt32BE(16), data.readUInt32BE(20))).toBe(240);
    }
});
