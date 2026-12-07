package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "inventory_adjustment")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class InventoryAdjustment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "inventory_adjustment_id")
    private Long inventoryAdjustmentId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_member_id", nullable = false)
    private Member actor;

    @Column(name = "previous_quantity", nullable = false)
    private int previousQuantity;

    @Column(name = "quantity_delta", nullable = false)
    private int quantityDelta;

    @Column(name = "resulting_quantity", nullable = false)
    private int resultingQuantity;

    @Column(nullable = false, length = 255)
    private String reason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public InventoryAdjustment(
            InventoryItem inventoryItem,
            Member actor,
            int previousQuantity,
            int quantityDelta,
            int resultingQuantity,
            String reason
    ) {
        this.inventoryItem = inventoryItem;
        this.actor = actor;
        this.previousQuantity = previousQuantity;
        this.quantityDelta = quantityDelta;
        this.resultingQuantity = resultingQuantity;
        this.reason = reason;
    }
}
