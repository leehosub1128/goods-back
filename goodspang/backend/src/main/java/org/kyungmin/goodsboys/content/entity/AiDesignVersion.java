package org.kyungmin.goodsboys.content.entity;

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
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(
        name = "ai_design_version",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_ai_design_version_ai_design_version_no", columnNames = {"ai_design_id", "version_no"})
        }
)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AiDesignVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ai_design_version_id")
    private Long aiDesignVersionId;

    @ManyToOne
    @JoinColumn(name = "ai_design_id", nullable = false)
    private AiDesignDocument aiDesignDocument;

    @Column(name = "version_no", nullable = false)
    private Integer versionNo;

    @Column(name = "design_json", nullable = false, columnDefinition = "TEXT")
    private String designJson;

    @Column(name = "design_name", length = 255)
    private String designName;

    @Column(name = "design_description", columnDefinition = "TEXT")
    private String designDescription;

    @Column(name = "preview_image_url", columnDefinition = "TEXT")
    private String previewImageUrl;

    @Column(name = "thumbnail_url", columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Column(name = "variant_name", length = 255)
    private String variantName;

    @Column(name = "parent_version_id")
    private Long parentVersionId;

    @Column(name = "canvas_width")
    private Integer canvasWidth;

    @Column(name = "canvas_height")
    private Integer canvasHeight;

    @Column(name = "object_count")
    private Integer objectCount;

    @Column(name = "text_object_count")
    private Integer textObjectCount;

    @Column(name = "path_object_count")
    private Integer pathObjectCount;

    @Column(name = "image_object_count")
    private Integer imageObjectCount;

    @Column(name = "primary_color", length = 50)
    private String primaryColor;

    @Column(name = "font_families", columnDefinition = "TEXT")
    private String fontFamilies;

    @Column(name = "mode", length = 30)
    private String mode;

    @Column(name = "goods_type", length = 100)
    private String goodsType;

    @Column(name = "design_type", length = 100)
    private String designType;

    @Column(name = "tone_and_mood", length = 255)
    private String toneAndMood;

    @Column(name = "request_message", columnDefinition = "TEXT")
    private String requestMessage;

    @Column(name = "product_name", length = 255)
    private String productName;

    @Column(name = "canvas_json", columnDefinition = "TEXT")
    private String canvasJson;

    @Column(name = "saved_at", length = 50)
    private String savedAt;

    @Column(name = "layer_count")
    private Integer layerCount;

    @Column(name = "layer_names", columnDefinition = "TEXT")
    private String layerNames;

    @Column(name = "object_types", columnDefinition = "TEXT")
    private String objectTypes;

    @Column(name = "text_contents", columnDefinition = "TEXT")
    private String textContents;

    @Enumerated(EnumType.STRING)
    @Column(name = "save_type", nullable = false, length = 20)
    private DesignVersionSaveType saveType;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public AiDesignVersion(AiDesignDocument aiDesignDocument,
                           Integer versionNo,
                           String designJson,
                           String designName,
                           String designDescription,
                           String previewImageUrl,
                           String thumbnailUrl,
                           String variantName,
                           Long parentVersionId,
                           Integer canvasWidth,
                           Integer canvasHeight,
                           Integer objectCount,
                           Integer textObjectCount,
                           Integer pathObjectCount,
                           Integer imageObjectCount,
                           String primaryColor,
                           String fontFamilies,
                           String mode,
                           String goodsType,
                           String designType,
                           String toneAndMood,
                           String requestMessage,
                           String productName,
                           String canvasJson,
                           String savedAt,
                           Integer layerCount,
                           String layerNames,
                           String objectTypes,
                           String textContents,
                           DesignVersionSaveType saveType) {
        this.aiDesignDocument = aiDesignDocument;
        this.versionNo = versionNo;
        this.designJson = designJson;
        this.designName = designName;
        this.designDescription = designDescription;
        this.previewImageUrl = previewImageUrl;
        this.thumbnailUrl = thumbnailUrl;
        this.variantName = variantName;
        this.parentVersionId = parentVersionId;
        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        this.objectCount = objectCount;
        this.textObjectCount = textObjectCount;
        this.pathObjectCount = pathObjectCount;
        this.imageObjectCount = imageObjectCount;
        this.primaryColor = primaryColor;
        this.fontFamilies = fontFamilies;
        this.mode = mode;
        this.goodsType = goodsType;
        this.designType = designType;
        this.toneAndMood = toneAndMood;
        this.requestMessage = requestMessage;
        this.productName = productName;
        this.canvasJson = canvasJson;
        this.savedAt = savedAt;
        this.layerCount = layerCount;
        this.layerNames = layerNames;
        this.objectTypes = objectTypes;
        this.textContents = textContents;
        this.saveType = saveType;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.saveType == null) {
            this.saveType = DesignVersionSaveType.MANUAL;
        }
    }
}
