package com.example.storeflow_back.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "issue")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Issue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "issue_id")
    private Long issueId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporter_id", nullable = false)
    private Member reporter;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignee_id")
    private Member assignee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inventory_item_id")
    private InventoryItem inventoryItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private IssueCategory category;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(name = "issue_type", nullable = false, length = 30)
    private IssueType issueType;

    @Column(length = 100)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private IssueStatus status;

    @Column(nullable = false, length = 30)
    private String priority;

    @Column(name = "processing_result", columnDefinition = "TEXT")
    private String processingResult;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Version
    @Column(nullable = false)
    private Long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "urgent_notified_at")
    private LocalDateTime urgentNotifiedAt;

    @Builder
    public Issue(Store store, Member reporter, InventoryItem inventoryItem, String title, String content, IssueType issueType,
                 String location, String priority) {
        this.store = store;
        this.reporter = reporter;
        this.inventoryItem = inventoryItem;
        this.title = title;
        this.content = content;
        this.issueType = issueType;
        this.location = location;
        this.status = IssueStatus.OPEN;
        this.priority = priority == null || priority.isBlank() ? "NORMAL" : priority;
    }

    public void assign(Member assignee) {
        this.assignee = assignee;
    }

    public void updatePriority(String priority) {
        this.priority = priority;
    }

    public void markUrgentNotified(LocalDateTime at) {
        this.urgentNotifiedAt = at;
    }

    public void clearUrgentNotified() {
        this.urgentNotifiedAt = null;
    }

    public void linkInventoryItem(InventoryItem inventoryItem) {
        this.inventoryItem = inventoryItem;
    }

    public void linkCategory(IssueCategory category) {
        this.category = category;
    }

    public void update(String title, String content, IssueType issueType, String location, String priority) {
        this.title = title;
        this.content = content;
        this.issueType = issueType;
        this.location = location;
        this.priority = priority;
    }

    public void transitionTo(IssueStatus nextStatus, String result, LocalDateTime now) {
        this.status = nextStatus;
        if (nextStatus == IssueStatus.RESOLVED) {
            this.processingResult = result;
            this.resolvedAt = now;
            this.closedAt = null;
        } else if (nextStatus == IssueStatus.CLOSED) {
            this.closedAt = now;
        } else if (nextStatus == IssueStatus.OPEN) {
            this.processingResult = null;
            this.resolvedAt = null;
            this.closedAt = null;
        }
    }
}
