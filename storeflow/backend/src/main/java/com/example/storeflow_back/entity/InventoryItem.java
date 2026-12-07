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
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "inventory_item")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class InventoryItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "inventory_item_id")
    private Long inventoryItemId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "current_quantity", nullable = false)
    private int currentQuantity;

    @Column(name = "target_quantity", nullable = false)
    private int targetQuantity;

    @Column(name = "reorder_point", nullable = false)
    private int reorderPoint;

    @Column(name = "photo_storage_key", length = 80)
    private String photoStorageKey;

    @Column(name = "photo_original_name")
    private String photoOriginalName;

    @Column(name = "photo_content_type", length = 20)
    private String photoContentType;

    @Column(name = "photo_size")
    private Long photoSize;

    @Column(name = "last_received_date")
    private LocalDate lastReceivedDate;

    @Column(name = "expiration_date")
    private LocalDate expirationDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private InventoryCategory category;

    @Version
    @Column(nullable = false)
    private Long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public InventoryItem(Store store, String name, int currentQuantity, int targetQuantity, int reorderPoint, InventoryCategory category, LocalDate lastReceivedDate, LocalDate expirationDate) {
        this.store = store;
        this.name = name;
        this.currentQuantity = currentQuantity;
        this.targetQuantity = targetQuantity;
        this.reorderPoint = reorderPoint;
        this.category = category;
        this.lastReceivedDate = lastReceivedDate;
        this.expirationDate = expirationDate;
        this.version = 0L;
    }

    public void updateConfiguration(String name, int targetQuantity, int reorderPoint, InventoryCategory category, LocalDate lastReceivedDate, LocalDate expirationDate) {
        this.name = name;
        this.targetQuantity = targetQuantity;
        this.reorderPoint = reorderPoint;
        this.category = category;
        this.lastReceivedDate = lastReceivedDate;
        this.expirationDate = expirationDate;
    }

    public void adjustQuantity(int quantityDelta) {
        long result = (long) currentQuantity + quantityDelta;
        if (result < 0 || result > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Inventory quantity must remain within the supported range.");
        }
        currentQuantity = (int) result;
    }

    public void setPhoto(String storageKey, String originalName, String contentType, long size) {
        this.photoStorageKey = storageKey;
        this.photoOriginalName = originalName;
        this.photoContentType = contentType;
        this.photoSize = size;
    }

    public void clearPhoto() {
        this.photoStorageKey = null;
        this.photoOriginalName = null;
        this.photoContentType = null;
        this.photoSize = null;
    }
}
