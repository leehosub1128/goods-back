package com.example.storeflow_back.notification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Entity
@Getter
@Table(name = "notification")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "notification_id")
    private Long notificationId;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(nullable = false, length = 50)
    private String type;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "event_key", nullable = false, unique = true, length = 160)
    private String eventKey;
    private Long storeId;
    private Long issueId;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    Notification(NotificationCommand command) {
        this.memberId = command.memberId();
        this.type = command.type();
        this.title = command.title();
        this.body = command.body();
        this.eventKey = command.eventKey();
        this.storeId = command.storeId();
        this.issueId = command.issueId();
        this.createdAt = Instant.now();
    }

    void markRead() {
        if (readAt == null) {
            readAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
        }
    }
}
