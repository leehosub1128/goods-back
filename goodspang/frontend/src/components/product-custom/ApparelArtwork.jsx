const neck = back => back ? 'Q250 34 296 24' : 'C214 64 286 64 296 24';
const body = (long, back) => 'M204 24 ' + neck(back) + (long
    ? ' L353 44 Q366 48 372 62 L478 378 L435 396 L375 239 L375 460 Q375 464 371 464 H129 Q125 464 125 460 L125 239 L65 396 L22 378 L128 62 Q134 48 147 44 Z'
    : ' L354 45 Q362 48 369 55 L476 158 L428 218 L377 181 L377 457 Q377 461 373 461 H127 Q123 461 123 457 L123 181 L72 218 L24 158 L131 55 Q138 48 146 45 Z');
const sleeve = long => long
    ? 'M218 26 Q256 15 291 42 L370 120 L326 458 H181 L117 132 Q131 72 218 26Z'
    : 'M209 58 Q264 34 303 66 L384 162 L341 369 L164 385 L111 152 Q141 96 209 58Z';

const pants = 'M146 30 H354 L369 462 H265 L250 206 L235 462 H131 Z';

// The outlines share the 724px coordinates of the blank catalogue photographs.
const blanks = {
    't-shirt': 'M300 99 Q362 121 424 99 L505 133 Q532 146 546 170 L616 293 L528 355 L511 342 L518 624 H209 L215 342 L197 355 L110 293 L180 172 Q194 146 218 134 Z',
    'long-sleeve': 'M300 91 Q362 109 424 91 L506 129 Q535 141 547 174 L618 622 L540 634 L510 537 L512 624 H215 L215 535 L187 634 L106 622 L176 191 Q184 146 213 132 Z',
    pants: 'M254 60 L469 60 Q489 165 490 215 L503 660 Q440 668 382 664 L362 277 L341 663 Q280 669 221 662 L230 209 Q230 153 254 60 Z',
};

function BlankGarment({ kind, clipId }) {
    const d = blanks[kind];
    return <svg className="product-apparel-artwork" viewBox="0 0 724 724" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox"><path transform={'scale(' + 1/724 + ')'} d={d} /></clipPath>
            <clipPath id={clipId + '-fabric'}><path d={d} /></clipPath>
            <filter id={clipId + '-texture'} colorInterpolationFilters="sRGB">
                <feColorMatrix type="saturate" values="0" />
                {kind === 'pants' && <feComponentTransfer>{['R','G','B'].map(c => {
                    const Channel = 'feFunc' + c;
                    return <Channel key={c} type="linear" slope=".55" intercept=".76" />;
                })}</feComponentTransfer>}
            </filter>
        </defs>
        <g clipPath={'url(#' + clipId + '-fabric)'} style={{ isolation: 'isolate' }}>
            <path d={d} fill="var(--product-solid-color, #fff)" />
            <image href={'/images/categories/' + kind + '-plain.jpg'} width="724" height="724"
                filter={'url(#' + clipId + '-texture)'} style={{ mixBlendMode: 'multiply' }} />
        </g>
    </svg>;
}

export default function ApparelArtwork({ longSleeve, trousers = false, clipId, placement = 'front-center' }) {
    const side = placement === 'left-sleeve' || placement === 'right-sleeve';
    const back = placement === 'back-center';
    if (!side && !back) return <BlankGarment kind={trousers ? 'pants' : longSleeve ? 'long-sleeve' : 't-shirt'} clipId={clipId} />;
    const shape = trousers ? pants : side ? sleeve(longSleeve) : body(longSleeve, back);
    const mirror = placement === 'right-sleeve' ? 'translate(500 0) scale(-1 1)' : '';
    return <svg className="product-apparel-artwork" viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true">
        <defs><clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path transform={mirror ? 'matrix(-.002 0 0 .002 1 0)' : 'scale(.002)'} d={shape} />
        </clipPath></defs>
        <g transform={mirror || undefined} stroke="var(--apparel-border, #bbc1c6)" strokeWidth="1.8" strokeLinejoin="round">
            <path d={shape} fill="var(--product-solid-color, #ffffff)" />
            <g fill="none" strokeWidth="1.4">
                {trousers ? <path d="M146 45 H354 M132 453 H235 M265 453 H368" /> : side ? <path d={longSleeve ? 'M180 447 H327' : 'M162 374 L344 358'} /> : <>
                    <path d={back ? 'M199 26 Q250 44 301 26' : 'M198 26 C209 76 291 76 302 26'} />
                    <path d={longSleeve ? 'M25 369 L68 386 M432 386 L475 369 M126 455 H374' : 'M30 152 L78 211 M422 211 L470 152 M124 452 H376'} />
                </>}
            </g>
        </g>
    </svg>;
}
