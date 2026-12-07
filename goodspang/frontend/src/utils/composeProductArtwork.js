import { artworkCors } from './artworkCors';

const loadImage = (src) => new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = artworkCors(src);
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('디자인 이미지를 합성할 수 없습니다. 원본 이미지를 확인해 주세요.'));
    image.src = src;
});

export const composeProductArtwork = async (layers, layerStates, previewArea) => {
    const scale = 1024 / Math.max(previewArea.width, previewArea.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(previewArea.width * scale);
    canvas.height = Math.round(previewArea.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('디자인 합성을 시작할 수 없습니다.');

    for (const layer of layers) {
        const image = await loadImage(layer.design.previewImageUrl);
        const state = layerStates[layer.layerId] || { x: 0, y: 0, scale: 1, rotation: 0 };
        const fit = Math.min(canvas.width / image.width, canvas.height / image.height);
        context.save();
        context.translate(canvas.width / 2 + state.x * scale, canvas.height / 2 + state.y * scale);
        context.rotate((state.rotation || 0) * Math.PI / 180);
        context.scale(state.scale, state.scale);
        context.drawImage(image, -image.width * fit / 2, -image.height * fit / 2,
            image.width * fit, image.height * fit);
        context.restore();
    }

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob || blob.size > 5 * 1024 * 1024) {
        throw new Error('합성 이미지가 너무 큽니다. 디자인을 간소화해 주세요.');
    }
    return new File([blob], 'product-artwork.png', { type: 'image/png' });
};
