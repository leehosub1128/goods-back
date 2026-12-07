const ProductCustomFormPanel = ({
    catalogId,
    onCatalogChange,
    catalogItems,
    selectedCatalog,
    variantSelections,
    onVariantChange,
    caseSwatchColors,
    onSubmit,
    isSubmitting,
    isNavigating,
}) => {
    const isColorSwatchOption = option => option.id === 'baseColor' || option.id === 'color';
    const options = [...selectedCatalog.options.filter(isColorSwatchOption), ...selectedCatalog.options.filter(o => !isColorSwatchOption(o))];

    return (
        <aside className="product-custom-form-card">
            <h2>상품 제작 설정</h2>
            <p>무지 상품과 바탕색을 고른 뒤, 원하는 디자인을 올려 보세요.</p>

            <form className="product-custom-form" onSubmit={onSubmit}>
                <div className="form-group">
                    <label htmlFor="catalogId">상품군 선택</label>
                    <select id="catalogId" value={catalogId} onChange={onCatalogChange}>
                        {catalogItems.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </div>

                {options.map((option) => (
                    <div key={option.id} className="form-group">
                        {isColorSwatchOption(option) ? <strong>{option.label} · {option.values.find(v => v.value === variantSelections[option.id])?.label || option.values[0].label}</strong>
                            : <label htmlFor={option.id}>{option.label}</label>}
                        {!isColorSwatchOption(option) && (
                            <select
                                id={option.id}
                                value={variantSelections[option.id] || ''}
                                onChange={(event) => onVariantChange(option.id, event.target.value)}
                            >
                                {option.values.map((value) => (
                                    <option key={value.value} value={value.value}>
                                        {value.label}
                                        {value.detail ? ` · ${value.detail}` : ''}
                                    </option>
                                ))}
                            </select>
                        )}
                        {isColorSwatchOption(option) && (
                            <div className="case-color-swatches" aria-label="상품 색상 빠른 선택">
                                {option.values.map((color) => (
                                    <button
                                        key={color.value}
                                        type="button"
                                        className={`case-color-swatch ${
                                            variantSelections[option.id] === color.value ? 'active' : ''
                                        }`}
                                        style={{ '--swatch-color': option.id === 'color' && color.value === 'clear' ? '#ffffff' : caseSwatchColors[color.value] }}
                                        onClick={() => onVariantChange(option.id, color.value)}
                                        aria-pressed={variantSelections[option.id] === color.value}
                                        aria-label={`${option.id === 'color' && color.value === 'clear' ? '화이트' : color.label} 색상`}
                                    >
                                        <span />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ))}

                <button type="submit" className="primary-submit-button" disabled={isSubmitting || isNavigating}>
                    {isSubmitting || isNavigating ? '저장 중...' : '상품 커스텀 요청 저장하기'}
                </button>
            </form>
        </aside>
    );
};

export default ProductCustomFormPanel;
