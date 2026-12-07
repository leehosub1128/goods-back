package org.kyungmin.goodsboys.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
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
@Table(name = "ai_design_document")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AiDesignDocument {

    @Id
    @Column(name = "ai_design_id", length = 255)
    private String aiDesignId;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "latest_version_no", nullable = false)
    private Integer latestVersionNo;

    @Enumerated(EnumType.STRING)
    @org.hibernate.annotations.ColumnDefault("'PENDING'")
    @Column(name = "review_status", nullable = false, length = 20)
    private DesignReviewStatus reviewStatus;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public AiDesignDocument(String aiDesignId, Long memberId, Long productId, Integer latestVersionNo) {
        this.aiDesignId = aiDesignId;
        this.memberId = memberId;
        this.productId = productId;
        this.latestVersionNo = latestVersionNo;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.latestVersionNo == null) {
            this.latestVersionNo = 1;
        }
        if (this.reviewStatus == null) {
            this.reviewStatus = DesignReviewStatus.PENDING;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public void updateLatestVersionNo(Integer latestVersionNo) {
        this.latestVersionNo = latestVersionNo;
    }

    public void updateReviewStatus(DesignReviewStatus reviewStatus) {
        this.reviewStatus = reviewStatus;
    }
}
