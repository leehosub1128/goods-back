import ProductCustomFormPanel from './ProductCustomFormPanel.jsx';
import ProductPreviewPanel from './ProductPreviewPanel.jsx';
import ProductSummaryCard from './ProductSummaryCard.jsx';

const ProductBuildPanel = ({ previewProps, formProps }) => {
    return (
        <section className="workspace-card product-build-card">
            <div className="product-build-preview">
                <ProductPreviewPanel {...previewProps} />
                <ProductSummaryCard {...previewProps} />
                <div className="product-build-settings">
                    <ProductCustomFormPanel {...formProps} />
                </div>
            </div>
        </section>
    );
};

export default ProductBuildPanel;
