import { useId } from 'react';

// The silhouette and the print area use the coordinates of the catalogue's blank cap photo.
const silhouette = 'M53 286 C50 262 49 243 54 217 C59 183 79 155 110 143 Q131 137 159 136 Q181 137 198 137 C231 137 253 158 263 181 Q276 217 287 257 C308 272 344 295 349 306 Q351 312 339 308 L316 300 Q303 285 275 298 C243 307 225 321 195 319 Q152 320 113 281 Q80 281 53 286Z';

export default function CapArtwork() {
    const id = useId();
    return <svg className="product-apparel-artwork" viewBox="30 111 338 230" aria-label="무지 볼캡 앞면" role="img">
        <defs><clipPath id={id}><path d={silhouette} /></clipPath>
            <filter id={id + '-weave'} colorInterpolationFilters="sRGB">
                <feColorMatrix type="saturate" values="0" />
                <feComponentTransfer><feFuncR type="linear" slope="1.24" intercept=".67" />
                    <feFuncG type="linear" slope="1.24" intercept=".67" /><feFuncB type="linear" slope="1.24" intercept=".67" />
                </feComponentTransfer>
            </filter></defs>
        <g clipPath={'url(#' + id + ')'} style={{ isolation: 'isolate' }}>
            <path d={silhouette} fill="var(--product-solid-color, #fff)" />
            <image href="/images/categories/cap.jpg" width="400" height="400"
                filter={'url(#' + id + '-weave)'} style={{ mixBlendMode: 'multiply' }} />
        </g></svg>;
}
