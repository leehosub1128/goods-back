import { useId } from 'react';

export default function PlainCaseArtwork({ plate, camera = false, clear = false }) {
    const id = useId();
    const [x,y,w,h,r] = plate.body;
    return <svg aria-hidden="true" className={'plain-case-photo' + (camera ? ' camera' : '')}
        viewBox={[x,y,w,h].join(' ')} preserveAspectRatio="none">
        <defs><clipPath id={id}>{camera ? plate.holes.map(([hx,hy,hw,hh,hr]) =>
            <rect key={hx + '-' + hy} x={hx} y={hy} width={hw} height={hh} rx={hr} />)
            : <rect x={x} y={y} width={w} height={h} rx={r} />}</clipPath></defs>
        <g clipPath={'url(#' + id + ')'} style={{ isolation: 'isolate' }}>
            <image href={'/images/case-models/' + plate.photo + '.jpg'} width="512" height="512" />
            {!camera && !clear && <rect x={x} y={y} width={w} height={h} rx={r}
                fill="var(--product-solid-color, #fff)" style={{ mixBlendMode: 'multiply' }} />}
        </g>
    </svg>;
}
