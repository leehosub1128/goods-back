import { describe, expect, test } from 'vitest';
import { floodFill } from './floodFill';

const image = (rows) => ({ width: rows[0].length, height: rows.length,
    data: new Uint8ClampedArray(rows.flat().flatMap((value) => [value, value, value, 255])) });

describe('paint bucket', () => {
    test('fills only connected pixels without changing the source', () => {
        const source = image([[255, 0, 255], [255, 0, 255]]);
        const before = source.data.slice();
        const result = floodFill(source, 0, 0, '#ff0000');
        expect([...result.slice(0, 4)]).toEqual([255, 0, 0, 255]);
        expect([...result.slice(12, 16)]).toEqual([255, 0, 0, 255]);
        expect(result[7]).toBe(0);
        expect(result[11]).toBe(0);
        expect(source.data).toEqual(before);
    });
    test('does not wrap across rows or cross diagonal boundaries', () => {
        const result = floodFill(image([[0, 255], [255, 0]]), 1, 0, '#ff0000');
        expect(result[7]).toBe(255);
        expect(result[11]).toBe(0);
    });
    test('accepts small color variations but preserves edges', () => {
        const result = floodFill(image([[255, 240, 180]]), 0.5, 0.5, '#123456');
        expect([...result.slice(4, 8)]).toEqual([18, 52, 86, 255]);
        expect(result[11]).toBe(0);
    });
    test('handles transparent regions independently of hidden RGB', () => {
        const result = floodFill({ width: 2, height: 1, data: new Uint8ClampedArray([0, 0, 0, 0, 255, 200, 50, 0]) }, 0, 0, '#ffffff');
        expect(result[7]).toBe(255);
    });
    test('ignores invalid coordinates, colors, and an already matching color', () => {
        const source = image([[255]]);
        expect(floodFill(source, -1, 0, '#000000')).toBeNull();
        expect(floodFill(source, 1, 0, '#000000')).toBeNull();
        expect(floodFill(source, 0, 0, 'red')).toBeNull();
        expect(floodFill(source, 0, 0, '#ffffff')).toBeNull();
    });
});
