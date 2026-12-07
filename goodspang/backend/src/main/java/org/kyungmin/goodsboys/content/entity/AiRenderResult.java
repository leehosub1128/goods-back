package org.kyungmin.goodsboys.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "ai_render_result")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AiRenderResult {

    @Id
    @Column(name = "ai_result_id", length = 255)
    private String aiResultId;

    @ManyToOne
    @JoinColumn(name = "ai_design_id", nullable = false)
    private AiDesignDocument aiDesignDocument;

    @Column(name = "version_no", nullable = false)
    private Integer versionNo;

    @Column(name = "result_image_url", nullable = false, columnDefinition = "TEXT")
    private String resultImageUrl;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public AiRenderResult(String aiResultId,
                          AiDesignDocument aiDesignDocument,
                          Integer versionNo,
                          String resultImageUrl) {
        this.aiResultId = aiResultId;
        this.aiDesignDocument = aiDesignDocument;
        this.versionNo = versionNo;
        this.resultImageUrl = resultImageUrl;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
