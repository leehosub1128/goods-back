export function alphaBounds(data, width, height) {
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] > 8) {
                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x);
                bottom = Math.max(bottom, y);
            }
        }
    }
    return right < left ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

export function containedBounds(bounds, imageWidth, imageHeight, boxWidth, boxHeight) {
    const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
    return {
        left: (boxWidth - imageWidth * scale) / 2 + bounds.left * scale,
        top: (boxHeight - imageHeight * scale) / 2 + bounds.top * scale,
        width: bounds.width * scale,
        height: bounds.height * scale,
    };
}

export function canvasContentBounds(objects, canvasWidth, canvasHeight) {
    const bounds = objects
        .filter((object) => object.visible !== false && object.opacity !== 0)
        .map((object) => object.getBoundingRect?.())
        .filter(Boolean);
    if (!bounds.length) return null;

    const left = Math.max(0, Math.floor(Math.min(...bounds.map((item) => item.left))));
    const top = Math.max(0, Math.floor(Math.min(...bounds.map((item) => item.top))));
    const right = Math.min(canvasWidth, Math.ceil(Math.max(...bounds.map((item) => item.left + item.width))));
    const bottom = Math.min(canvasHeight, Math.ceil(Math.max(...bounds.map((item) => item.top + item.height))));
    return right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : null;
}
