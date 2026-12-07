export const composeHumanArtwork = (sourceImage) => new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1024;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('디자인 이미지를 합성할 수 없습니다.');
            const { x = 0, y = 0, scale = 1, rotation = 0 } = sourceImage.transform;
            const fit = Math.min(720 / image.naturalWidth, 700 / image.naturalHeight);
            context.translate(512 + x * 2.2, 405 + y * 2);
            context.rotate(rotation * Math.PI / 180);
            context.scale(scale, scale);
            context.drawImage(image, -image.naturalWidth * fit / 2, -image.naturalHeight * fit / 2,
                image.naturalWidth * fit, image.naturalHeight * fit);
            canvas.toBlob((blob) => {
                if (!blob || blob.size > 5 * 1024 * 1024) {
                    reject(new Error('합성한 디자인 이미지가 너무 큽니다.'));
                    return;
                }
                resolve(new File([blob], 'human-preview-artwork.png', { type: 'image/png' }));
            }, 'image/png');
        } catch (error) {
            reject(error);
        }
    };
    image.onerror = () => reject(new Error('디자인 이미지를 불러오지 못했습니다.'));
    image.src = sourceImage.url;
});
