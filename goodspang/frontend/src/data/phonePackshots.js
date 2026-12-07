import { PHONE_CASE_MODELS } from './customProductCatalog';

const studioPhoto = /^\/images\/studio-shots\/(tideline|afterfive|leafnote|orbitroom|jazzpress|crumbclub|trailstamp|playgrid)-([123])\.jpg(?:\?release=a7142e9)?$/;
const collectionPhoto = /^\/images\/studio-drop1\/item-(?:0[1-9]|[1-5][0-9]|6[0-4])\.jpg$/;
export const isStudioPhoto = src => studioPhoto.test(src || '') || collectionPhoto.test(src || '');
export const studioPhotoUrl = src => studioPhoto.test(src || '') ? src.split('?')[0] + '?release=a7142e9' : src;

// Measurements in the six 512px photographic plates. Holes keep the actual lenses, flash and rim visible.
const photos = [
    ['iphone-15', [151,32,211,455,35], [[161,43,117,121,31]]],
    ['iphone-16', [146,33,216,454,34], [[161,44,71,126,34],[239,91,24,24,12]]],
    ['iphone-15-pro-max', [142,25,230,463,37], [[151,36,147,145,36]]],
    ['galaxy-s24', [151,33,213,453,30], [[165,46,54,54,27],[165,98,54,54,27],[165,149,54,54,27],[230,75,19,19,9]]],
    ['galaxy-s24-ultra', [136,26,239,461,6], [[153,37,64,63,32],[153,98,64,64,32],[153,161,64,63,32],[223,49,39,39,20],[224,111,37,37,19],[232,90,18,18,9]]],
    ['iphone-se-3', [148,36,216,451,37], [[161,49,50,49,25],[214,60,39,25,12]]],
].map(([photo, body, holes]) => ({ photo, body, holes }));

// Related models use a representative camera layout, not a claim of physical case compatibility.
const variants = {
    'iphone-15': { 'iphone-13-mini': .89, 'iphone-13': .99, 'iphone-14': .99, 'iphone-14-plus': 1.06, 'iphone-15-plus': 1.06 },
    'iphone-16': { 'iphone-16-plus': 1.06 },
    'iphone-15-pro-max': { 'iphone-13-pro': .92, 'iphone-13-pro-max': .99, 'iphone-14-pro': .93, 'iphone-14-pro-max': 1,
        'iphone-15-pro': .93, 'iphone-16-pro': .96, 'iphone-16-pro-max': 1.02 },
    'galaxy-s24': { 'galaxy-s23': .99, 'galaxy-s23-plus': 1.05, 'galaxy-s23-fe': 1.035,
        'galaxy-s24-plus': 1.055, 'galaxy-s24-fe': 1.06, 'galaxy-s25': .995, 'galaxy-s25-plus': 1.05 },
    'galaxy-s24-ultra': { 'galaxy-s23-ultra': 1 },
};

export const casePlates = PHONE_CASE_MODELS.flatMap(({ value: id, label }) => {
    const plate = photos.find(p => p.photo === id || Object.hasOwn(variants[p.photo] || {}, id));
    return plate ? [{ ...plate, id, label, scale: variants[plate.photo]?.[id] || 1 }] : [];
});
export const defaultCasePlate = casePlates.find(p => p.id === 'iphone-15-pro-max');

// Only calibrated catalogue photographs can be projected; leave independent sellers' images alone.
export function phonePackshot(product) {
    const src = product?.thumbnailUrl || '';
    // Studio prints are centered motifs: extend the background edge, not the motif, over the camera end.
    if (studioPhoto.exec(src)?.[2] === '1') return { src: studioPhotoUrl(src), crop: [30,31,40,59], edgeCap: true };
    if (/^\/images\/retail\/gp26-phonecase-\d{2}\.svg(?:\?v=packshot1)?$/.test(src)) return { src, crop: [31,34,38,51] };
    if (product?.name === '하드폰 케이스' && (!src || src === '/images/categories/phone-case.jpg')) return { src: null };
    return null;
}

export function phoneOptionPlate(raw) {
    if (!raw) return undefined;
    try {
        const value = JSON.parse(raw);
        return value?.type === 'phone-case' ? casePlates.find(p => p.id === value.model) : undefined;
    } catch { return undefined; }
}
export const phoneOptionLabel = raw => phoneOptionPlate(raw)?.label || '';
