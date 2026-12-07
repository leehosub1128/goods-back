package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity @Getter @NoArgsConstructor
@Table(name = "content_report", uniqueConstraints = @UniqueConstraint(columnNames = {"reporter_id", "target_type", "target_id"}))
public class ContentReport {
    public enum TargetType { PRODUCT, DESIGN, DESIGNER }
    public enum Reason { SPAM, COPYRIGHT, ABUSE, INAPPROPRIATE, OTHER }
    public enum Status { OPEN, REVIEWING, RESOLVED, DISMISSED }
    public enum Action { NONE, SUSPEND, RESTORE, DELETE }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "reporter_id", nullable = false) private Long reporterId;
    @Enumerated(EnumType.STRING) @Column(name = "target_type", nullable = false, length = 30) private TargetType targetType;
    @Column(name = "target_id", nullable = false, length = 255) private String targetId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30) private Reason reason;
    @Column(length = 2000) private String detail;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30) private Status status;
    @Column(name = "processing_note", length = 2000) private String processingNote;
    @Column(name = "processed_by") private Long processedBy;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt;
    @Column(name = "updated_at", nullable = false) private LocalDateTime updatedAt;
    @Version private long version;
    @Column(name = "owner_id_snapshot", updatable = false) private Long ownerIdSnapshot;
    @Column(name = "evidence_snapshot", columnDefinition = "TEXT", updatable = false) private String evidenceSnapshot;

    public ContentReport(Long reporter, TargetType type, String target, Reason reason, String detail) {
        this(reporter, type, target, reason, detail, null, null);
    }
    public ContentReport(Long reporter, TargetType type, String target, Reason reason, String detail,
                         Long ownerIdSnapshot, String evidenceSnapshot) {
        this.ownerIdSnapshot = ownerIdSnapshot;
        this.evidenceSnapshot = evidenceSnapshot;
        this.reporterId = reporter; this.targetType = type; this.targetId = target;
        this.reason = reason; this.detail = detail; this.status = Status.OPEN;
        this.createdAt = this.updatedAt = LocalDateTime.now();
    }
    public void process(Status status, String note, Long admin) {
        this.status = status; this.processingNote = note; this.processedBy = admin;
        this.updatedAt = LocalDateTime.now();
    }
}
