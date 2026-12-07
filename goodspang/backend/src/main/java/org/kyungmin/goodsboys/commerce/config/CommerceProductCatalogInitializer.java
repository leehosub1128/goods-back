package org.kyungmin.goodsboys.commerce.config;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Category;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.commerce.service.CharacterPrints;
import org.kyungmin.goodsboys.commerce.repository.CategoryRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Component
@RequiredArgsConstructor
public class CommerceProductCatalogInitializer implements ApplicationRunner {

    public static final String DESIGN_REQUEST_PRODUCT_NAME = "디자인 요청 기본 상품";

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    @Override
    @Transactional(transactionManager = "commerceTransactionManager")
    public void run(ApplicationArguments args) {
        productRepository.lockRetailCatalog();
        // Keep the original product IDs and thumbnails accessible to historical orders.
        productRepository.retirePaperPrints(java.util.stream.IntStream.rangeClosed(1, 19)
                .mapToObj(i -> String.format(java.util.Locale.ROOT, "/images/retail/gp26-design-%02d.svg", i)).toList());
        productRepository.findByStatusAndHashtagsContaining(ProductStatus.SOLD_OUT, "#출시예정")
                .forEach(Product::publishSeededShowcase);
        Category phoneCaseCategory = getOrCreateCategory("폰케이스", 10);
        Category apparelCategory = getOrCreateCategory("의류", 20);
        Category accessoryCategory = getOrCreateCategory("액세서리", 30);
        Category designRequestCategory = getOrCreateCategory("디자인 요청", 40);
        productRepository.findFirstByHashtagsAndStatusOrderByProductIdAsc(CharacterPrints.SKU, ProductStatus.HIDDEN)
                .orElseGet(() -> productRepository.save(Product.builder().name("굿즈팡 디지털 디자인 이용권")
                        .hashtags(CharacterPrints.SKU).category(designRequestCategory).status(ProductStatus.HIDDEN)
                        .basePrice(CharacterPrints.PRICE).salePrice(CharacterPrints.PRICE).build()));

        getOrCreateProduct(
                "하드폰 케이스",
                "디자인 커스텀용 기본 폰케이스 상품입니다.",
                phoneCaseCategory,
                new BigDecimal("12900"),
                new BigDecimal("9900")
        );
        getOrCreateProduct(
                "반팔 티셔츠",
                "디자인 커스텀용 기본 반팔 상품입니다.",
                apparelCategory,
                new BigDecimal("19900"),
                new BigDecimal("15900")
        );
        getOrCreateProduct(
                "긴팔 티셔츠",
                "디자인 커스텀용 기본 긴팔 상품입니다.",
                apparelCategory,
                new BigDecimal("24900"),
                new BigDecimal("19900")
        );
        getOrCreateProduct(
                "아크릴 키링",
                "디자인 커스텀용 기본 키링 상품입니다.",
                accessoryCategory,
                new BigDecimal("7900"),
                new BigDecimal("5900")
        );
        addKeycap(accessoryCategory, "daisy", "레몬 데이지 키캡 키링", "레몬 옐로 키캡에 하얀 데이지를 담은 아크릴 키링입니다.");
        addKeycap(accessoryCategory, "cherry", "핑크 체리 키캡 키링", "분홍 키캡 위에 빨간 체리 두 알을 그린 아크릴 키링입니다.");
        addKeycap(accessoryCategory, "orbit", "미드나이트 오빗 키캡 키링", "짙은 남색 키캡에 고리가 있는 행성과 작은 별을 담은 아크릴 키링입니다.");
        getOrCreateProduct(
                DESIGN_REQUEST_PRODUCT_NAME,
                "디자인 등록 신청 전용 기본 상품입니다.",
                designRequestCategory,
                new BigDecimal("0"),
                new BigDecimal("0")
        );
    }

    private void addKeycap(Category category, String design, String name, String description) {
        String image = "/images/retail/keycap-" + design + ".webp";
        if (productRepository.existsByThumbnailUrl(image)) return;
        BigDecimal price = BigDecimal.valueOf(7900);
        productRepository.save(Product.builder()
                .name(name).description(description).category(category)
                .hashtags("#키캡 #아크릴키링 #시연상품").thumbnailUrl(image)
                .basePrice(price).salePrice(price).status(ProductStatus.SALE).build());
    }

    private Category getOrCreateCategory(String name, int sortOrder) {
        return categoryRepository.findAll().stream()
                .filter(category -> name.equals(category.getName()))
                .findFirst()
                .orElseGet(() -> categoryRepository.save(
                        Category.builder()
                                .name(name)
                                .sortOrder(sortOrder)
                                .build()
                ));
    }

    private Product getOrCreateProduct(
            String name,
            String description,
            Category category,
            BigDecimal basePrice,
            BigDecimal salePrice
    ) {
        List<Product> products = productRepository.findAll();
        Product existing = products.stream()
                .filter(product -> name.equals(product.getName()))
                .findFirst()
                .orElse(null);
        if (existing != null) {
            return existing;
        }

        return productRepository.save(Product.builder()
                .name(name)
                .description(description)
                .category(category)
                .basePrice(basePrice)
                .salePrice(salePrice)
                .status(ProductStatus.SALE)
                .thumbnailUrl(null)
                .build());
    }
}
