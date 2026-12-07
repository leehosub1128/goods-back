import { useId } from 'react';
import { defaultCasePlate, phonePackshot } from '../data/phonePackshots';

export function CaseImage({ plate, print, name, className }) {
    const mask = useId();
    const [x,y,w,h,r] = plate.body;
    const cap = h * .25;
    const crop = print.crop;
    const photo = '/images/case-models/' + plate.photo + '.jpg';
    const source = crop && <image href={print.src} width="100" height="100" preserveAspectRatio="none" />;
    return <svg className={className} preserveAspectRatio="xMidYMid meet" style={{ isolation: 'isolate' }} viewBox="0 0 512 512" role="img" aria-label={name + ' · ' + plate.label + ' 착용 목업'}>
        <defs><mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
            <rect x={x} y={y} width={w} height={h} rx={r} fill="white" />
            {plate.holes.map(([hx,hy,hw,hh,hr]) => <rect key={hx+'-'+hy} x={hx} y={hy} width={hw} height={hh} rx={hr} fill="black" />)}
        </mask></defs>
        {plate.scale < 1 && <image href={photo} width="512" height="512" />}
        <g transform={plate.scale !== 1 ? `translate(256 256) scale(${plate.scale}) translate(-256 -256)` : undefined}>
            <image href={photo} width="512" height="512" />
            {crop && <g mask={'url(#'+mask+')'} style={{ mixBlendMode: 'multiply' }}>
                <g transform={`translate(0 ${2*(y+cap)}) scale(1 -1)`}>
                    <svg x={x} y={y+cap} width={w} height={cap+.4} viewBox={[crop[0],crop[1],crop[2],print.edgeCap ? 1 : crop[3]/3].join(' ')} preserveAspectRatio="none">{source}</svg>
                </g>
                <svg x={x} y={y+cap-.3} width={w} height={h-cap+.3} viewBox={crop.join(' ')} preserveAspectRatio="none">{source}</svg>
            </g>}
        </g>
    </svg>;
}

export default function ProductPhoto({ product, className, plate = defaultCasePlate }) {
    const print = phonePackshot(product);
    return print ? <CaseImage plate={plate} print={print} name={product.name} className={className} />
        : <img src={product.thumbnailUrl} alt={product.name} className={className} loading="lazy" />;
}
