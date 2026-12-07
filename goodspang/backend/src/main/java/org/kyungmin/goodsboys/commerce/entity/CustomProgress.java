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

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "custom_progress")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "custom_progress_id")
    private Long customProgressId;

    @ManyToOne
    @JoinColumn(name = "custom_product_id", nullable = false)
    private CustomProduct customProduct;

    @Column(name = "step_name", nullable = false, length = 100)
    private String stepName;

    @Column(name = "step_status", nullable = false, length = 50)
    private String stepStatus;

    @Column(columnDefinition = "TEXT")
    private String memo;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private LocalDateTime changedAt;

    @Builder
    public CustomProgress(CustomProduct customProduct, String stepName, String stepStatus, String memo) {
        this.customProduct = customProduct;
        this.stepName = stepName;
        this.stepStatus = stepStatus;
        this.memo = memo;
    }

    @PrePersist
    protected void onCreate() {
        this.changedAt = LocalDateTime.now();
    }
}
