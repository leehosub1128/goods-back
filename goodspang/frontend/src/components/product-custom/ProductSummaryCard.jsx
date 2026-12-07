import { buildProductSummary } from '../../utils/productSummary';

const ProductSummaryCard = ({ selectedCatalog, variantSelections = {}, designLayers = [], phoneStageStyle }) => {
    const summary = buildProductSummary(selectedCatalog, variantSelections, designLayers);
    return (
    <aside className="product-summary-card" aria-label="상품 상세 미리보기 요약">
        <div className="product-summary-thumb" style={{ backgroundColor: phoneStageStyle?.['--product-solid-color'] || '#fff', border: '1px solid #e5e7eb' }}>
            {summary.thumbnail && <img src={summary.thumbnail} style={{ objectFit: 'contain' }} alt="선택한 디자인" />}
        </div>
        <div className="product-summary-copy">
            <span>상품 상세 미리보기</span>
            <strong>{summary.name}</strong>
            <p>{summary.options}</p>
            <p>인쇄 영역 {summary.printArea?.width} × {summary.printArea?.height} · 디자인 {summary.layerCount}개</p>
            <small>바탕색과 선택 옵션 요약입니다. 디자인 배치는 위 미리보기에서 확인하세요.</small>
        </div>
    </aside>
);
};

export default ProductSummaryCard;
