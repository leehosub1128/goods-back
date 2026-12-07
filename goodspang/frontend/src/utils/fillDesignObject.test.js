import { afterEach, expect, test, vi } from 'vitest';
import { Point, util } from 'fabric';
import { fillDesignObject } from './fillDesignObject';

afterEach(() => vi.restoreAllMocks());

test('fills image pixels in place after rotation, scaling and translation', () => {
    const pixels = new Uint8ClampedArray([255,255,255,255, 0,0,0,255, 255,255,255,255, 0,0,0,255]);
    const context = { drawImage: vi.fn(), getImageData: () => ({ width: 2, height: 2, data: pixels }), putImageData: vi.fn() };
    const replacement = { getContext: () => context };
    vi.spyOn(document, 'createElement').mockReturnValue(replacement);
    const matrix = util.composeMatrix({ translateX: 50, translateY: 40, angle: 90, scaleX: 2, scaleY: 3 });
    const target = { type: 'image', width: 2, height: 2, opacity: .4, customId: 'existing', displayName: '사진',
        calcTransformMatrix: () => matrix, getElement: () => ({}),
        set(patch) { Object.assign(this, patch); }, setElement: vi.fn() };
    const point = new Point(-.5, -.5).transform(matrix);
    expect(fillDesignObject(target, point, '#ff0000')).toBe(true);
    expect([...pixels]).toEqual([255,0,0,255, 0,0,0,255, 255,0,0,255, 0,0,0,255]);
    expect(target.setElement).toHaveBeenCalledWith(replacement, { width: 2, height: 2 });
    expect(target).toMatchObject({ opacity: .4, customId: 'existing', displayName: '사진' });
});

test('image read failure leaves the original unchanged', () => {
    vi.spyOn(document, 'createElement').mockReturnValue({ getContext: () => ({ drawImage: () => { throw new Error('CORS'); } }) });
    const target = { type: 'image', width: 2, height: 2, calcTransformMatrix: () => [1,0,0,1,0,0],
        getElement: () => ({}), set: vi.fn(), setElement: vi.fn() };
    expect(() => fillDesignObject(target, { x: 0, y: 0 }, '#ff0000')).toThrow('CORS');
    expect(target.set).not.toHaveBeenCalled();
    expect(target.setElement).not.toHaveBeenCalled();
});
