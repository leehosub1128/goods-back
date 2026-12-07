package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.InventoryAdjustment;
import com.example.storeflow_back.entity.InventoryCategory;
import com.example.storeflow_back.entity.InventoryItem;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class InventoryDto {

    public record CreateInventoryItemRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @PositiveOrZero Integer currentQuantity,
            @NotNull @PositiveOrZero Integer targetQuantity,
            @NotNull @PositiveOrZero Integer reorderPoint,
            Long categoryId,
            LocalDate lastReceivedDate,
            LocalDate expirationDate
    ) {
    }

    // categoryId is a full replace, not a partial patch: omitting it (null) clears any existing
    // category assignment rather than leaving it unchanged — every caller must resend the item's
    // current categoryId to keep it.
    public record UpdateInventoryItemRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @PositiveOrZero Integer targetQuantity,
            @NotNull @PositiveOrZero Integer reorderPoint,
            @NotNull @PositiveOrZero Long version,
            Long categoryId,
            LocalDate lastReceivedDate,
            LocalDate expirationDate
    ) {
    }

    public record AdjustInventoryRequest(
            @NotNull Integer quantityDelta,
            @NotBlank @Size(max = 255) String reason,
            @NotNull @PositiveOrZero Long version
    ) {
    }

    public record InventoryItemResponse(
            Long inventoryItemId,
            Long storeId,
            String name,
            int currentQuantity,
            int targetQuantity,
            int reorderPoint,
            int recommendedOrderQuantity,
            boolean hasPhoto,
            Long version,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            Long categoryId,
            String categoryName,
            LocalDate lastReceivedDate,
            LocalDate expirationDate
    ) {
        public static InventoryItemResponse from(InventoryItem item) {
            int recommendedOrderQuantity = item.getCurrentQuantity() <= item.getReorderPoint()
                    ? Math.max(item.getTargetQuantity() - item.getCurrentQuantity(), 0)
                    : 0;
            InventoryCategory category = item.getCategory();
            return new InventoryItemResponse(
                    item.getInventoryItemId(),
                    item.getStore().getStoreId(),
                    item.getName(),
                    item.getCurrentQuantity(),
                    item.getTargetQuantity(),
                    item.getReorderPoint(),
                    recommendedOrderQuantity,
                    item.getPhotoStorageKey() != null,
                    item.getVersion(),
                    item.getCreatedAt(),
                    item.getUpdatedAt(),
                    category == null ? null : category.getCategoryId(),
                    category == null ? null : category.getName(),
                    item.getLastReceivedDate(),
                    item.getExpirationDate()
            );
        }
    }

    public record InventoryAdjustmentResponse(
            Long inventoryAdjustmentId,
            Long inventoryItemId,
            Long actorMemberId,
            String actorName,
            int previousQuantity,
            int quantityDelta,
            int resultingQuantity,
            String reason,
            LocalDateTime createdAt
    ) {
        public static InventoryAdjustmentResponse from(InventoryAdjustment adjustment) {
            return new InventoryAdjustmentResponse(
                    adjustment.getInventoryAdjustmentId(),
                    adjustment.getInventoryItem().getInventoryItemId(),
                    adjustment.getActor().getMemberId(),
                    adjustment.getActor().getName(),
                    adjustment.getPreviousQuantity(),
                    adjustment.getQuantityDelta(),
                    adjustment.getResultingQuantity(),
                    adjustment.getReason(),
                    adjustment.getCreatedAt()
            );
        }
    }

    public record InventoryCategoryRequest(@NotBlank @Size(max = 40) String name) {
    }

    public record InventoryCategoryResponse(Long categoryId, String name) {
        public static InventoryCategoryResponse from(InventoryCategory category) {
            return new InventoryCategoryResponse(category.getCategoryId(), category.getName());
        }
    }

    public record ParseReceiptTextRequest(@NotBlank @Size(max = 8_000) String recognizedText) {
    }

    public record ApplyReceiptRequest(
            @NotBlank @Size(max = 80) String requestId,
            @NotNull @Size(min = 1, max = 100) List<@jakarta.validation.Valid ReceiptLine> lines
    ) {}

    public record ReceiptLine(
            @NotBlank @Size(max = 120) String name,
            @NotNull @jakarta.validation.constraints.Positive Integer quantity,
            LocalDate receivedDate,
            LocalDate expirationDate
    ) {}

    public record ReceiptInventoryCandidate(
            String name,
            int quantity,
            LocalDate receivedDate,
            LocalDate expirationDate,
            String rawLine,
            double confidence
    ) {
    }

    public record ReceiptParseResponse(String recognizedText, List<ReceiptInventoryCandidate> candidates) {
    }
}
