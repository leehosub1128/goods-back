package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "order_item")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_item_id")
    private Long orderItemId;

    @ManyToOne
    @JoinColumn(name = "order_id", nullable = false)
    private Orders order;

    @ManyToOne
    @JoinColumn(name = "product_id")
    private Product product;

    @ManyToOne
    @JoinColumn(name = "custom_product_id")
    private CustomProduct customProduct;

    @Column(name = "product_name_snapshot", nullable = false, length = 255)
    private String productNameSnapshot;

    @Column(name = "option_summary_json", columnDefinition = "TEXT")
    private String optionSummaryJson;

    @Column(name = "design_snapshot_json", columnDefinition = "TEXT")
    private String designSnapshotJson;

    @Column(name = "design_preview_image_url", columnDefinition = "TEXT")
    private String designPreviewImageUrl;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice;

    @Column(name = "total_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalPrice;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public OrderItem(Orders order,
                     Product product,
                     CustomProduct customProduct,
                     String productNameSnapshot,
                     String optionSummaryJson,
                     String designSnapshotJson,
                     String designPreviewImageUrl,
                     Integer quantity,
                     BigDecimal unitPrice,
                     BigDecimal totalPrice) {
        this.order = order;
        this.product = product;
        this.customProduct = customProduct;
        this.productNameSnapshot = productNameSnapshot;
        this.optionSummaryJson = optionSummaryJson;
        this.designSnapshotJson = designSnapshotJson;
        this.designPreviewImageUrl = designPreviewImageUrl;
        this.quantity = quantity;
        this.unitPrice = unitPrice;
        this.totalPrice = totalPrice;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.quantity == null) {
            this.quantity = 1;
        }
    }
}
