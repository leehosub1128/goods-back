package com.example.storeflow_back.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "inventory_receipt", uniqueConstraints = @UniqueConstraint(columnNames = {"store_id", "request_id"}))
public class InventoryReceipt {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "store_id", nullable = false)
    private Long storeId;
    @Column(name = "request_id", nullable = false, length = 80)
    private String requestId;
    @Column(nullable = false, columnDefinition = "text")
    private String payload;
    @CreationTimestamp
    private LocalDateTime createdAt;

    public InventoryReceipt(Long storeId, String requestId, String payload) {
        this.storeId = storeId;
        this.requestId = requestId;
        this.payload = payload;
    }
}
