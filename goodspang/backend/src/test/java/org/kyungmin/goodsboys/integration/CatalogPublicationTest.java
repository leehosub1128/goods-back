package org.kyungmin.goodsboys.integration;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.config.CommerceProductCatalogInitializer;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.commerce.service.ProductService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;

class CatalogPublicationTest extends AbstractIntegrationTest {
    @Autowired ProductRepository products;
    @Autowired ProductService catalog;
    @Autowired CommerceProductCatalogInitializer initializer;

    @Test
    @Transactional("commerceTransactionManager")
    void republishesInPlaceAndKeepsInternalRequestProductOutOfShopPagination() {
        var sample = products.saveAndFlush(Product.builder().name("catalog publication test")
                .basePrice(BigDecimal.TEN).salePrice(BigDecimal.TEN).status(ProductStatus.SOLD_OUT)
                .thumbnailUrl("/images/retail/gp26-bag-01.svg").hashtags("#GP26컬렉션 #출시예정 #gp26-bag-01").build());
        initializer.run(null);
        products.flush();
        var result = catalog.getPage(0, 10, "catalog publication test", "", false);
        assertThat(result.totalElements()).isEqualTo(1);
        assertThat(result.items().getFirst().getProductId()).isEqualTo(sample.getProductId());
        assertThat(result.items().getFirst().getStatus()).isEqualTo(ProductStatus.SALE);
        var base = CommerceProductCatalogInitializer.DESIGN_REQUEST_PRODUCT_NAME;
        assertThat(catalog.getPage(0, 10, base, "", false).totalElements()).isZero();
        assertThat(catalog.getAllProduct()).anyMatch(p -> base.equals(p.getName()));
    }
}
