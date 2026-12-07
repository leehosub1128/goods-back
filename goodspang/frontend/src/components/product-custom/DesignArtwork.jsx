import { useEffect, useRef, useState } from 'react';
import { alphaBounds, containedBounds } from '../../utils/artworkBounds.js';
import { artworkCors } from '../../utils/artworkCors';

export default function DesignArtwork({ src, title, children }) {
    const imageRef = useRef(null);
    const [frame, setFrame] = useState(null);

    useEffect(() => {
        const image = imageRef.current;
        let bounds = null;
        let disposed = false;
        const measure = () => {
            if (disposed || !image.naturalWidth || !image.clientWidth) return;
            const full = { left: 0, top: 0, width: image.naturalWidth, height: image.naturalHeight };
            setFrame(containedBounds(bounds || full, image.naturalWidth, image.naturalHeight, image.clientWidth, image.clientHeight));
        };
        const load = () => {
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            try {
                const context = canvas.getContext('2d', { willReadFrequently: true });
                context.drawImage(image, 0, 0);
                bounds = alphaBounds(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
            } catch {
                // Cross-origin images remain usable with their full image bounds.
                bounds = null;
            }
            measure();
        };
        image.addEventListener('load', load);
        const observer = new ResizeObserver(measure);
        observer.observe(image);
        if (image.complete && image.naturalWidth) load();
        return () => { disposed = true; observer.disconnect(); image.removeEventListener('load', load); };
    }, [src]);

    return <>
        <img ref={imageRef} src={src} crossOrigin={artworkCors(src)} alt={title}
            onError={(event) => {
                if (event.currentTarget.crossOrigin === 'anonymous') {
                    event.currentTarget.removeAttribute('crossorigin');
                    event.currentTarget.src = src;
                }
            }}
            className="product-design-overlay-image" draggable="false" />
        <div className="product-design-selection" style={frame || { inset: 0 }}>
            {children}
        </div>
    </>;
}
