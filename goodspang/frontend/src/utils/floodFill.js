// Return a separate paint layer, keeping the source pixels and objects editable.
export function floodFill({ data, width, height }, x, y, color, tolerance = 24) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= width || y >= height || !/^#[0-9a-f]{6}$/i.test(color)) return null;
    const seed = (y * width + x) * 4;
    const target = data.slice(seed, seed + 4);
    const replacement = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
    if (target[3] === 255 && replacement.every((value, index) => value === target[index])) return null;
    const pixels = new Uint8ClampedArray(data.length);
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0;
    let tail = 1;
    queue[0] = y * width + x;
    visited[queue[0]] = 1;
    while (head < tail) {
        const index = queue[head++];
        const offset = index * 4;
        if (Math.abs(data[offset + 3] - target[3]) > tolerance ||
            (target[3] !== 0 && replacement.some((_, channel) => Math.abs(data[offset + channel] - target[channel]) > tolerance))) continue;
        pixels.set([...replacement, 255], offset);
        const neighbors = [];
        if (index % width > 0) neighbors.push(index - 1);
        if (index % width < width - 1) neighbors.push(index + 1);
        if (index >= width) neighbors.push(index - width);
        if (index < width * (height - 1)) neighbors.push(index + width);
        for (const neighbor of neighbors) {
            if (!visited[neighbor]) {
                visited[neighbor] = 1;
                queue[tail++] = neighbor;
            }
        }
    }
    return pixels;
}
