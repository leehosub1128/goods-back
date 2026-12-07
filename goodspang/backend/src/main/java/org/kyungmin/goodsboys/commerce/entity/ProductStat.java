package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "product_stat")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ProductStat {

    @Id
    @Column(name = "product_id")
    private Long productId;

    @MapsId
    @OneToOne
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(name = "view_count", nullable = false)
    private Integer viewCount;

    @Column(name = "like_count", nullable = false)
    private Integer likeCount;

    @Column(name = "review_count", nullable = false)
    private Integer reviewCount;

    @Column(name = "order_count", nullable = false)
    private Integer orderCount;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public ProductStat(Product product, Integer viewCount, Integer likeCount, Integer reviewCount, Integer orderCount) {
        this.product = product;
        this.viewCount = viewCount;
        this.likeCount = likeCount;
        this.reviewCount = reviewCount;
        this.orderCount = orderCount;
    }

    @PrePersist
    protected void onCreate() {
        this.updatedAt = LocalDateTime.now();
        if (this.viewCount == null) {
            this.viewCount = 0;
        }
        if (this.likeCount == null) {
            this.likeCount = 0;
        }
        if (this.reviewCount == null) {
            this.reviewCount = 0;
        }
        if (this.orderCount == null) {
            this.orderCount = 0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
