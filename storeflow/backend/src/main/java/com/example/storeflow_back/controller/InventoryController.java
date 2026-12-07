package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.InventoryDto.AdjustInventoryRequest;
import com.example.storeflow_back.dto.InventoryDto.CreateInventoryItemRequest;
import com.example.storeflow_back.dto.InventoryDto.InventoryAdjustmentResponse;
import com.example.storeflow_back.dto.InventoryDto.InventoryCategoryRequest;
import com.example.storeflow_back.dto.InventoryDto.InventoryCategoryResponse;
import com.example.storeflow_back.dto.InventoryDto.InventoryItemResponse;
import com.example.storeflow_back.dto.InventoryDto.ParseReceiptTextRequest;
import com.example.storeflow_back.dto.InventoryDto.ReceiptParseResponse;
import com.example.storeflow_back.dto.InventoryDto.UpdateInventoryItemRequest;
import com.example.storeflow_back.service.InventoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<InventoryItemResponse>>> getInventoryItems(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(inventoryService.getInventoryItems(memberId, storeId)));
    }

    @GetMapping("/{inventoryItemId}")
    public ResponseEntity<ApiResponse<InventoryItemResponse>> getInventoryItem(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.getInventoryItem(memberId, storeId, inventoryItemId)
        ));
    }

    @GetMapping("/{inventoryItemId}/history")
    public ResponseEntity<ApiResponse<List<InventoryAdjustmentResponse>>> getHistory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId
    ) {
        return ResponseEntity.ok(ApiResponse.success(inventoryService.getHistory(memberId, storeId, inventoryItemId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<InventoryItemResponse>> createInventoryItem(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody CreateInventoryItemRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
                inventoryService.createInventoryItem(memberId, storeId, request),
                "Inventory item created."
        ));
    }

    @PostMapping("/receipts/parse")
    public ResponseEntity<ApiResponse<ReceiptParseResponse>> parseReceiptText(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody ParseReceiptTextRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.parseReceiptText(memberId, storeId, request),
                "Receipt text parsed."
        ));
    }

    @PostMapping("/receipts/apply")
    public ResponseEntity<ApiResponse<List<InventoryItemResponse>>> applyReceipt(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody com.example.storeflow_back.dto.InventoryDto.ApplyReceiptRequest request) {
        return ResponseEntity.ok(ApiResponse.success(inventoryService.applyReceipt(memberId, storeId, request)));
    }

    @PostMapping(value = "/receipts/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ReceiptParseResponse>> scanReceiptPhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestPart("photo") MultipartFile photo
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.scanReceiptPhoto(memberId, storeId, photo),
                "Receipt photo scanned."
        ));
    }

    @PutMapping("/{inventoryItemId}")
    public ResponseEntity<ApiResponse<InventoryItemResponse>> updateInventoryItem(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId,
            @Valid @RequestBody UpdateInventoryItemRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.updateInventoryItem(memberId, storeId, inventoryItemId, request),
                "Inventory item updated."
        ));
    }

    @PutMapping(value = "/{inventoryItemId}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<InventoryItemResponse>> uploadPhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId,
            @RequestPart("photo") MultipartFile photo
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.uploadPhoto(memberId, storeId, inventoryItemId, photo),
                "Inventory photo updated."
        ));
    }

    @GetMapping("/{inventoryItemId}/photo")
    public ResponseEntity<Resource> downloadPhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId
    ) {
        InventoryService.PhotoDownload download = inventoryService.downloadPhoto(memberId, storeId, inventoryItemId);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(download.contentType())).body(download.resource());
    }

    @DeleteMapping("/{inventoryItemId}/photo")
    public ResponseEntity<ApiResponse<InventoryItemResponse>> deletePhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.deletePhoto(memberId, storeId, inventoryItemId),
                "Inventory photo removed."
        ));
    }

    @PostMapping("/{inventoryItemId}/adjustments")
    public ResponseEntity<ApiResponse<InventoryItemResponse>> adjustInventoryItem(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long inventoryItemId,
            @Valid @RequestBody AdjustInventoryRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.adjustInventoryItem(memberId, storeId, inventoryItemId, request),
                "Inventory adjusted."
        ));
    }

    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<InventoryCategoryResponse>>> getCategories(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(inventoryService.getCategories(memberId, storeId)));
    }

    @PostMapping("/categories")
    public ResponseEntity<ApiResponse<InventoryCategoryResponse>> createCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody InventoryCategoryRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(inventoryService.createCategory(memberId, storeId, request)));
    }

    @PutMapping("/categories/{categoryId}")
    public ResponseEntity<ApiResponse<InventoryCategoryResponse>> updateCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long categoryId,
            @Valid @RequestBody InventoryCategoryRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                inventoryService.updateCategory(memberId, storeId, categoryId, request)));
    }

    @DeleteMapping("/categories/{categoryId}")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long categoryId
    ) {
        inventoryService.deleteCategory(memberId, storeId, categoryId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
