import { afterEach, expect, test, vi } from 'vitest';
import { composeProductArtwork } from './composeProductArtwork.js';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

test('combines both layers in order with their saved placement and rotation', async () => {
    const context = {
        save: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        scale: vi.fn(),
        drawImage: vi.fn(),
        restore: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
        .mockImplementation((callback) => callback(new Blob(['artwork'], { type: 'image/png' })));
    vi.stubGlobal('Image', class {
        width = 100;
        height = 50;
        set src(value) {
            this.url = value;
            queueMicrotask(() => this.onload());
        }
    });

    const file = await composeProductArtwork([
        { layerId: 'a', design: { previewImageUrl: '/a.png' } },
        { layerId: 'b', design: { previewImageUrl: '/b.png' } },
    ], { b: { x: 10, y: -5, scale: 2, rotation: 90 } }, { width: 200, height: 100 });

    expect(file.type).toBe('image/png');
    expect(context.drawImage).toHaveBeenCalledTimes(2);
    expect(context.drawImage.mock.calls.map(([image]) => image.url)).toEqual(['/a.png', '/b.png']);
    expect(context.translate).toHaveBeenNthCalledWith(2, 563.2, 230.4);
    expect(context.rotate).toHaveBeenNthCalledWith(2, Math.PI / 2);
    expect(context.scale).toHaveBeenNthCalledWith(2, 2, 2);
});
