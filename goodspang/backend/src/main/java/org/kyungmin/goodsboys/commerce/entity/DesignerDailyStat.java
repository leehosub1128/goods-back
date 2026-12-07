package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDate;

@Entity
@Getter
@NoArgsConstructor
@Table(name = "designer_daily_stat", uniqueConstraints = @UniqueConstraint(columnNames = {"designer_id", "stat_date", "event_type", "target_id"}))
public class DesignerDailyStat {
    public enum EventType { STORE_VIEW, PRODUCT_CLICK, DESIGN_CLICK, FOLLOW }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "designer_id", nullable = false) private Long designerId;
    @Column(name = "stat_date", nullable = false) private LocalDate statDate;
    @Enumerated(EnumType.STRING) @Column(name = "event_type", nullable = false, length = 30) private EventType eventType;
    @Column(name = "target_id", nullable = false, length = 255) private String targetId;
    @Column(name = "event_count", nullable = false) private long eventCount;
}
