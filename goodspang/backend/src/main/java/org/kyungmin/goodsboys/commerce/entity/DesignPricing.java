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
@Table(name = "design_pricing")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DesignPricing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "pricing_id")
    private Long pricingId;

    @ManyToOne
    @JoinColumn(name = "custom_product_id", nullable = false)
    private CustomProduct customProduct;

    @ManyToOne
    @JoinColumn(name = "admin_member_id", nullable = false)
    private Member adminMember;

    @Column(name = "base_product_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseProductPrice;

    @Column(name = "design_work_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal designWorkPrice;

    @Column(name = "extra_option_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal extraOptionPrice;

    @Column(name = "final_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal finalPrice;

    @Enumerated(EnumType.STRING)
    @Column(name = "pricing_status", nullable = false, length = 30)
    private PricingStatus pricingStatus;

    @Column(columnDefinition = "TEXT")
    private String comment;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public DesignPricing(CustomProduct customProduct,
                         Member adminMember,
                         BigDecimal baseProductPrice,
                         BigDecimal designWorkPrice,
                         BigDecimal extraOptionPrice,
                         BigDecimal finalPrice,
                         PricingStatus pricingStatus,
                         String comment) {
        this.customProduct = customProduct;
        this.adminMember = adminMember;
        this.baseProductPrice = baseProductPrice;
        this.designWorkPrice = designWorkPrice;
        this.extraOptionPrice = extraOptionPrice;
        this.finalPrice = finalPrice;
        this.pricingStatus = pricingStatus;
        this.comment = comment;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.baseProductPrice == null) {
            this.baseProductPrice = BigDecimal.ZERO;
        }
        if (this.designWorkPrice == null) {
            this.designWorkPrice = BigDecimal.ZERO;
        }
        if (this.extraOptionPrice == null) {
            this.extraOptionPrice = BigDecimal.ZERO;
        }
        if (this.finalPrice == null) {
            this.finalPrice = BigDecimal.ZERO;
        }
        if (this.pricingStatus == null) {
            this.pricingStatus = PricingStatus.REQUESTED;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
