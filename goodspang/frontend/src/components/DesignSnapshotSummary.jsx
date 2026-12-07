import { CUSTOM_PRODUCT_CATALOG } from '../data/customProductCatalog';

const formatPercent = (value) => `${Math.round(Number(value || 0) * 100)}%`;

export default function DesignSnapshotSummary({ designSnapshotJson, designVersionNo }) {
    let snapshot;
    try {
        snapshot = JSON.parse(designSnapshotJson);
    } catch {
        snapshot = null;
    }

    if (!snapshot || !Array.isArray(snapshot.layers)) {
        return designVersionNo ? <p>신청 디자인 버전: v{designVersionNo}</p> : null;
    }

    const catalog = CUSTOM_PRODUCT_CATALOG.find((item) => item.id === snapshot.catalogId);
    const variants = Object.entries(snapshot.variantSelections || {}).map(([key, value]) => {
        const option = catalog?.options?.find((entry) => entry.id === key);
        const choice = option?.values?.find((entry) => entry.value === value);
        return { key, label: option?.label || key, value: choice?.label || String(value) };
    });

    return (
        <div className="design-snapshot-summary">
            <p>신청 시안{designVersionNo ? ` v${designVersionNo}` : ''} · 레이어 {snapshot.layers.length}개</p>
            {variants.length > 0 && (
                <ul aria-label="선택한 상품 옵션">
                    {variants.map((variant) => <li key={variant.key}>{variant.label}: {variant.value}</li>)}
                </ul>
            )}
            <details>
                <summary>레이어 배치 확인</summary>
                <ol>
                    {snapshot.layers.map((layer, index) => (
                        <li key={index}>
                            {index + 1}번 · 가로 {formatPercent(layer.x)}, 세로 {formatPercent(layer.y)} ·
                            크기 {Number(layer.scale ?? 1).toFixed(2)}배 · 회전 {Number(layer.rotation || 0)}°
                        </li>
                    ))}
                </ol>
            </details>
        </div>
    );
}
