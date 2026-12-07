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

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "design_draft")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DesignDraft {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "design_draft_id")
    private Long designDraftId;

    @ManyToOne
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @ManyToOne
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "ai_design_id", nullable = false, unique = true, length = 255)
    private String aiDesignId;

    @Column(name = "current_version_no", nullable = false)
    private Integer currentVersionNo;

    @Column(name = "preview_image_url", columnDefinition = "TEXT")
    private String previewImageUrl;

    @Column(name = "thumbnail_url", columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "save_status", nullable = false, length = 30)
    private DesignSaveStatus saveStatus;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private DesignDraftStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "visibility_status", nullable = false, length = 20)
    private VisibilityStatus visibilityStatus;

    @Column(name = "last_saved_at")
    private LocalDateTime lastSavedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public DesignDraft(Member member,
                       Product product,
                       String title,
                       String description,
                       String aiDesignId,
                       Integer currentVersionNo,
                       String previewImageUrl,
                       String thumbnailUrl,
                       DesignSaveStatus saveStatus,
                       DesignDraftStatus status,
                       VisibilityStatus visibilityStatus,
                       LocalDateTime lastSavedAt) {
        this.member = member;
        this.product = product;
        this.title = title;
        this.description = description;
        this.aiDesignId = aiDesignId;
        this.currentVersionNo = currentVersionNo;
        this.previewImageUrl = previewImageUrl;
        this.thumbnailUrl = thumbnailUrl;
        this.saveStatus = saveStatus;
        this.status = status;
        this.visibilityStatus = visibilityStatus;
        this.lastSavedAt = lastSavedAt;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.currentVersionNo == null) {
            this.currentVersionNo = 1;
        }
        if (this.saveStatus == null) {
            this.saveStatus = DesignSaveStatus.TEMP_SAVED;
        }
        if (this.status == null) {
            this.status = DesignDraftStatus.EDITING;
        }
        if (this.visibilityStatus == null) {
            this.visibilityStatus = VisibilityStatus.PRIVATE;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
    public void syncFromDesignSave(
            Member member,
            Product product,
            String title,
            String description,
            Integer currentVersionNo,
            String previewImageUrl,
            String thumbnailUrl
    ) {
        this.member = member;
        this.product = product;
        this.title = title;
        this.description = description;
        this.currentVersionNo = currentVersionNo == null ? 1 : Math.max(currentVersionNo, 1);
        this.previewImageUrl = previewImageUrl;
        this.thumbnailUrl = thumbnailUrl;
        this.saveStatus = DesignSaveStatus.TEMP_SAVED;
        this.status = DesignDraftStatus.EDITING;
        this.visibilityStatus = VisibilityStatus.PRIVATE;
        this.lastSavedAt = LocalDateTime.now();
    }
}

