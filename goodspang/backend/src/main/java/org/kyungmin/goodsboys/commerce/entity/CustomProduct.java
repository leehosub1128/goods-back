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
@Table(name = "custom_product")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "custom_product_id")
    private Long customProductId;

    @ManyToOne
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @ManyToOne
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne
    @JoinColumn(name = "design_draft_id", nullable = false)
    private DesignDraft designDraft;

    @Column(name = "ai_result_id", length = 255)
    private String aiResultId;

    @Column(name = "preview_image_url", columnDefinition = "TEXT")
    private String previewImageUrl;

    @Column(name = "final_image_url", columnDefinition = "TEXT")
    private String finalImageUrl;

    @Column(name = "design_snapshot_json", columnDefinition = "TEXT")
    private String designSnapshotJson;

    @Column(name = "design_version_no")
    private Integer designVersionNo;

    @Column(name = "submission_key", unique = true, length = 100)
    private String submissionKey;

    @Column(name = "detail_description", columnDefinition = "TEXT")
    private String detailDescription;

    @Column(name = "customization_json", columnDefinition = "TEXT")
    private String customizationJson;

    @Column(name = "published_product_id")
    private Long publishedProductId;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    public void publish(Long productId) {
        this.publishedProductId = productId;
        this.publishedAt = LocalDateTime.now();
        approve();
    }

    public void updateCustomization(String customizationJson) {
        this.customizationJson = customizationJson;
    }

    @Column(name = "final_price", precision = 10, scale = 2)
    private BigDecimal finalPrice;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CustomProductStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public CustomProduct(Member member,
                         Product product,
                         DesignDraft designDraft,
                         String aiResultId,
                         String previewImageUrl,
                         String finalImageUrl,
                         BigDecimal finalPrice,
                         CustomProductStatus status) {
        this.member = member;
        this.product = product;
        this.designDraft = designDraft;
        this.aiResultId = aiResultId;
        this.previewImageUrl = previewImageUrl;
        this.finalImageUrl = finalImageUrl;
        this.finalPrice = finalPrice;
        this.status = status;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.status == null) {
            this.status = CustomProductStatus.DRAFT;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
    public void syncFromDesignSave(
            Member member,
            Product product,
            DesignDraft designDraft,
            String previewImageUrl,
            String finalImageUrl
    ) {
        this.member = member;
        this.product = product;
        this.designDraft = designDraft;
        this.previewImageUrl = previewImageUrl;
        this.finalImageUrl = finalImageUrl;

        if (this.status == null) {
            this.status = CustomProductStatus.DRAFT;
        }
    }

    public void submitForInspection() {
        this.status = CustomProductStatus.INSPECTION_PENDING;
    }

    public void setDesignSnapshot(String designSnapshotJson, Integer designVersionNo) {
        this.designSnapshotJson = designSnapshotJson;
        this.designVersionNo = designVersionNo;
    }

    public void setSubmissionKey(String submissionKey) {
        this.submissionKey = submissionKey;
    }

    public void approve() {
        this.status = CustomProductStatus.APPROVED;
    }

    public void confirmPrice(BigDecimal price) {
        if (price == null || price.signum() <= 0) {
            throw new IllegalArgumentException("확정 가격은 0보다 커야 합니다.");
        }
        this.finalPrice = price;
    }

    public void reject() {
        this.status = CustomProductStatus.REJECTED;
    }

    public void updateDetailDescription(String detailDescription) {
        this.detailDescription = detailDescription;
    }
}

