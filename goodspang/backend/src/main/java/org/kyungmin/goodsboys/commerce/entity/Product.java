package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "product")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "product_id")
    private Long productId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 500)
    private String hashtags;

    @ManyToOne
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(name = "base_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal basePrice;

    @Column(name = "sale_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal salePrice;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProductStatus status;

    @Column(name = "thumbnail_url", columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Product(String name,
                   String description,
                   String hashtags,
                   Category category,
                   BigDecimal basePrice,
                   BigDecimal salePrice,
                   ProductStatus status,
                   String thumbnailUrl) {
        this.name = name;
        this.description = description;
        this.hashtags = hashtags;
        this.category = category;
        this.basePrice = basePrice;
        this.salePrice = salePrice;
        this.status = status;
        this.thumbnailUrl = thumbnailUrl;
    }

    public void changeSalePrice(BigDecimal price) {
        if (price == null || price.signum() <= 0) {
            throw new IllegalArgumentException("판매 가격은 0보다 커야 합니다.");
        }
        this.salePrice = price;
    }

    public boolean isShowcaseOnly() {
        return hashtags != null && java.util.Arrays.asList(hashtags.split("\\s+")).contains("#시연상품");
    }

    public void publishSeededShowcase() {
        if (status != ProductStatus.SOLD_OUT || thumbnailUrl == null || hashtags == null) return;
        var tags = java.util.Arrays.asList(hashtags.split("\\s+"));
        int marker = tags.indexOf("#출시예정");
        if (marker < 0) return;
        String file = thumbnailUrl.substring(thumbnailUrl.lastIndexOf('/') + 1);
        boolean retail = thumbnailUrl.matches("/images/retail/gp26-(bag|cap|crocs|griptok|keyring|pants|phonecase|sticker|tshirt)-[0-9]{2}\\.svg")
                && tags.contains("#GP26컬렉션") && tags.contains("#" + file.replace(".svg", ""));
        boolean studio = tags.contains("#쇼케이스") && (
                (thumbnailUrl.matches("/images/studio-shots/[a-z]+-[123]\\.jpg")
                        && tags.contains("#gp-studio-v1-" + file.replace(".jpg", "")))
                || (thumbnailUrl.matches("/images/studio-drop1/item-[0-9]{2}\\.jpg")
                        && tags.contains("#gp-studio-drop1-" + file.substring(5, 7))));
        if (retail || studio) {
            tags.set(marker, "#시연상품");
            hashtags = String.join(" ", tags);
            status = ProductStatus.SALE;
        }
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.status == null) {
            this.status = ProductStatus.SALE;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
