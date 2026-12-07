package org.kyungmin.goodsboys.commerce.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.common.exception.CustomException;

import java.math.BigDecimal;
import static org.assertj.core.api.Assertions.*;

class ShowcaseSaleTest {
    @ParameterizedTest
    @CsvSource({
            "/images/retail/gp26-tshirt-01.svg, #GP26컬렉션 #gp26-tshirt-01",
            "/images/studio-shots/tideline-1.jpg, #쇼케이스 #gp-studio-v1-tideline-1",
            "/images/studio-drop1/item-64.jpg, #쇼케이스 #gp-studio-drop1-64"
    })
    void listsSeededPhysicalGoodsForDemoOnly(String image, String skuTags) {
        var product = Product.builder().status(ProductStatus.SOLD_OUT).thumbnailUrl(image)
                .salePrice(BigDecimal.TEN).hashtags("#출시예정 " + skuTags).build();
        product.publishSeededShowcase();
        product.publishSeededShowcase();
        assertThat(product.getStatus()).isEqualTo(ProductStatus.SALE);
        assertThat(product.getHashtags()).isEqualTo("#시연상품 " + skuTags);
        assertThat(product.getThumbnailUrl()).isEqualTo(image);
        assertThat(product.getSalePrice()).isEqualTo(BigDecimal.TEN);
        assertThatThrownBy(() -> PurchaseEligibility.requireSale(product)).isInstanceOf(CustomException.class);
    }

    @Test
    void doesNotRelistMembersStockHiddenProductsOrRetiredPaperPrints() {
        for (var product : java.util.List.of(
                Product.builder().status(ProductStatus.SOLD_OUT).thumbnailUrl("/uploads/mine.jpg").hashtags("#출시예정").build(),
                Product.builder().status(ProductStatus.HIDDEN).thumbnailUrl("/images/retail/gp26-tshirt-01.svg").hashtags("#출시예정 #GP26컬렉션 #gp26-tshirt-01").build(),
                Product.builder().status(ProductStatus.SOLD_OUT).thumbnailUrl("/images/retail/gp26-design-01.svg").hashtags("#출시예정 #GP26컬렉션 #gp26-design-01").build())) {
            var previous = product.getStatus();
            product.publishSeededShowcase();
            assertThat(product.getStatus()).isEqualTo(previous);
            assertThat(product.isShowcaseOnly()).isFalse();
        }
        assertThatCode(() -> PurchaseEligibility.requireSale(Product.builder().status(ProductStatus.SALE).build())).doesNotThrowAnyException();
    }
}
