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
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "product_inspection")
@Check(constraints = "((product_id is not null and custom_product_id is null) or (product_id is null and custom_product_id is not null))")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ProductInspection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "inspection_id")
    private Long inspectionId;

    @ManyToOne
    @JoinColumn(name = "product_id")
    private Product product;

    @ManyToOne
    @JoinColumn(name = "custom_product_id")
    private CustomProduct customProduct;

    @ManyToOne
    @JoinColumn(name = "admin_member_id", nullable = false)
    private Member adminMember;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspection_status", nullable = false, length = 30)
    private InspectionStatus inspectionStatus;

    @Column(columnDefinition = "TEXT")
    private String comment;

    @Column(name = "inspected_at")
    private LocalDateTime inspectedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public ProductInspection(Product product,
                             CustomProduct customProduct,
                             Member adminMember,
                             InspectionStatus inspectionStatus,
                             String comment,
                             LocalDateTime inspectedAt) {
        this.product = product;
        this.customProduct = customProduct;
        this.adminMember = adminMember;
        this.inspectionStatus = inspectionStatus;
        this.comment = comment;
        this.inspectedAt = inspectedAt;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.inspectionStatus == null) {
            this.inspectionStatus = InspectionStatus.PENDING;
        }
    }
}
