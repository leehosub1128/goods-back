import { Point, util } from 'fabric';
import { floodFill } from './floodFill';

export function fillDesignObject(target, point, color) {
    if (!target || !/^#[0-9a-f]{6}$/i.test(color)) return false;
    if (target.type !== 'image') {
        if (!['rect', 'circle', 'triangle', 'path', 'textbox', 'text', 'i-text', 'polygon', 'ellipse'].includes(target.type)) return false;
        if (target.fill === color) return false;
        target.set({ fill: color });
        return true;
    }

    const local = new Point(point.x, point.y).transform(util.invertTransform(target.calcTransformMatrix()));
    const x = local.x + target.width / 2;
    const y = local.y + target.height / 2;
    if (x < 0 || y < 0 || x >= target.width || y >= target.height) return false;

    const source = document.createElement('canvas');
    source.width = target.width;
    source.height = target.height;
    const context = source.getContext('2d', { willReadFrequently: true });
    // Bake the visible image pixels, not its position, rotation, or opacity.
    context.drawImage(target.getElement(), target.cropX || 0, target.cropY || 0,
        target.width, target.height, 0, 0, target.width, target.height);
    const snapshot = context.getImageData(0, 0, source.width, source.height);
    const pixels = floodFill(snapshot, x, y, color);
    if (!pixels) return false;
    for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset + 3]) snapshot.data.set(pixels.subarray(offset, offset + 4), offset);
    }
    context.putImageData(snapshot, 0, 0);
    target.set({ filters: [], resizeFilter: undefined, cropX: 0, cropY: 0 });
    target.setElement(source, { width: target.width, height: target.height });
    target.set({ dirty: true });
    return true;
}
