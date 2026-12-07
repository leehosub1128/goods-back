package com.example.storeflow_back.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "issue_preset")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IssuePreset {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "preset_id")
    private Long presetId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(name = "issue_type", nullable = false, length = 30)
    private IssueType issueType;

    @Column(length = 100)
    private String location;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public IssuePreset(Store store, String name, String title, String content, IssueType issueType, String location) {
        this.store = store;
        this.name = name;
        this.title = title;
        this.content = content;
        this.issueType = issueType;
        this.location = location;
    }

    public void update(String name, String title, String content, IssueType issueType, String location) {
        this.name = name;
        this.title = title;
        this.content = content;
        this.issueType = issueType;
        this.location = location;
    }
}
