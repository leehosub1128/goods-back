export const VECTOR_EDITOR = 'vector-lab';
export const POLYGON_MIN = 3;
export const POLYGON_MAX = 32;
export function vectorSource(version) {
    try {
        const data = JSON.parse(version?.designJson);
        return data?.editor === VECTOR_EDITOR ? data : null;
    } catch { return null; }
}

// Only allow the drawing primitives and style properties produced by this editor.
const types = new Set('Layer Group Path CompoundPath PointText Gradient Color GradientStop Point Segment Matrix dictionary gradient rgb gray'.split(' '));
const fields = new Set('children applyMatrix matrix pivot selected data label polygonSides segments closed fillColor fillRule strokeColor strokeWidth strokeJoin strokeCap miterLimit strokeScaling opacity content fontFamily fontWeight fontSize justification leading'.split(' '));
export function validateVectorScene(scene) {
    let budget = 300000;
    function check(value, depth) {
        if (--budget < 0 || depth > 64) return false;
        if (Array.isArray(value)) {
            if (typeof value[0] === 'string' && !types.has(value[0]) && !/^#\d+$/.test(value[0])) return false;
            return value.every(child => check(child, depth + 1));
        }
        if (value && typeof value === 'object') return Object.entries(value).every(([k,v]) =>
            (fields.has(k) || /^#\d+$/.test(k)) && check(v,depth+1));
        return value == null || ['string','boolean'].includes(typeof value) || Number.isFinite(value);
    }
    if (!Array.isArray(scene) || !check(scene,0)) throw new Error('지원하지 않는 벡터 디자인 형식입니다.');
    return scene;
}
