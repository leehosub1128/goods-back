package com.example.storeflow_back.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(
        name = "notification_preference",
        uniqueConstraints = @UniqueConstraint(columnNames = {"store_id", "member_id", "type"})
)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NotificationPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "preference_id")
    private Long preferenceId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false)
    private boolean enabled;

    @Column(name = "threshold_percent")
    private Integer thresholdPercent;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public NotificationPreference(Store store, Member member, String type, boolean enabled, Integer thresholdPercent) {
        this.store = store;
        this.member = member;
        this.type = type;
        this.enabled = enabled;
        this.thresholdPercent = thresholdPercent;
    }

    public void update(boolean enabled, Integer thresholdPercent) {
        this.enabled = enabled;
        this.thresholdPercent = thresholdPercent;
    }
}
