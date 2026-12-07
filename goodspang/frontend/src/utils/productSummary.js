export function buildProductSummary(catalog, selections = {}, layers = [], product) {
    const optionLabels = (catalog?.options || []).map((option) => {
        const selected = option.values?.find((value) => value.value === selections[option.id]);
        return selected ? `${option.label}: ${selected.label}` : '';
    }).filter(Boolean);
    return {
        name: catalog?.name || product?.name || '상품을 선택해주세요',
        thumbnail: product?.thumbnailUrl || layers[0]?.design?.previewImageUrl || '',
        options: optionLabels.length ? optionLabels.join(' · ') : '기본 옵션',
        printArea: catalog?.printAreaByPlacement?.[selections.placement] || catalog?.printArea,
        layerCount: layers.length,
    };
}
