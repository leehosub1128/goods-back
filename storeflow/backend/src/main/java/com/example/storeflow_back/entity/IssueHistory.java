package com.example.storeflow_back.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "issue_history")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IssueHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "history_id")
    private Long historyId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "issue_id", nullable = false)
    private Issue issue;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id", nullable = false)
    private Member actor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30, updatable = false)
    private IssueHistoryAction action;

    @Column(name = "from_status", length = 30, updatable = false)
    @Enumerated(EnumType.STRING)
    private IssueStatus fromStatus;

    @Column(name = "to_status", length = 30, updatable = false)
    @Enumerated(EnumType.STRING)
    private IssueStatus toStatus;

    @Column(columnDefinition = "TEXT", updatable = false)
    private String detail;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public IssueHistory(Issue issue, Member actor, IssueHistoryAction action,
                        IssueStatus fromStatus, IssueStatus toStatus, String detail) {
        this.issue = issue;
        this.actor = actor;
        this.action = action;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.detail = detail;
    }
}
