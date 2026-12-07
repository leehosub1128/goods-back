package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.InventoryDto.AdjustInventoryRequest;
import com.example.storeflow_back.dto.InventoryDto.CreateInventoryItemRequest;
import com.example.storeflow_back.dto.InventoryDto.InventoryAdjustmentResponse;
import com.example.storeflow_back.dto.InventoryDto.InventoryItemResponse;
import com.example.storeflow_back.dto.InventoryDto.ParseReceiptTextRequest;
import com.example.storeflow_back.dto.InventoryDto.ReceiptInventoryCandidate;
import com.example.storeflow_back.dto.InventoryDto.ReceiptParseResponse;
import com.example.storeflow_back.dto.InventoryDto.UpdateInventoryItemRequest;
import com.example.storeflow_back.dto.InventoryDto.InventoryCategoryRequest;
import com.example.storeflow_back.dto.InventoryDto.InventoryCategoryResponse;
import com.example.storeflow_back.entity.InventoryAdjustment;
import com.example.storeflow_back.entity.InventoryCategory;
import com.example.storeflow_back.entity.InventoryItem;
import com.example.storeflow_back.entity.NotificationPreference;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import com.example.storeflow_back.repository.InventoryAdjustmentRepository;
import com.example.storeflow_back.repository.InventoryCategoryRepository;
import com.example.storeflow_back.repository.InventoryItemRepository;
import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.Resource;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InventoryService {

    private static final Pattern DATE_PATTERN = Pattern.compile("(20\\d{2}|\\d{2})[.\\-/년\\s]+(\\d{1,2})[.\\-/월\\s]+(\\d{1,2})");
    private static final Pattern QUANTITY_PATTERN = Pattern.compile("(\\d{1,5})\\s*(개|박스|box|BOX|ea|EA|팩|봉|병|통|캔)?");

    private final InventoryItemRepository inventoryItemRepository;
    private final InventoryAdjustmentRepository inventoryAdjustmentRepository;
    private final NotificationPreferenceRepository notificationPreferenceRepository;
    private final InventoryCategoryRepository inventoryCategoryRepository;
    private final StoreService storeService;
    // ponytail: reuses issue attachment storage for inventory photos too (same disk-backed
    // save/load/delete contract); split into a generic FileStorageService if a third feature needs it.
    private final IssueFileService files;
    @Autowired
    private ApplicationEventPublisher domainEvents;
    @Autowired
    private ReceiptOcrService receiptOcrService;
    @Autowired
    private com.example.storeflow_back.repository.InventoryReceiptRepository receipts;
    @Autowired
    private com.example.storeflow_back.repository.StoreRepository storeRepository;

    @Transactional
    public List<InventoryItemResponse> applyReceipt(Long memberId, Long storeId,
            com.example.storeflow_back.dto.InventoryDto.ApplyReceiptRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        // Serialize receipt imports per store; the receipt marker and all stock changes commit together.
        storeRepository.lockById(storeId).orElseThrow(() -> new EntityNotFoundException("매장을 찾을 수 없습니다."));
        String payload = request.lines().toString();
        var previous = receipts.findByStoreIdAndRequestId(storeId, request.requestId());
        if (previous.isPresent()) {
            if (!previous.get().getPayload().equals(payload)) {
                throw new IllegalArgumentException("이미 반영된 요청입니다. 목록을 새로고침해 주세요.");
            }
            return getInventoryItems(memberId, storeId);
        }
        List<InventoryItem> items = new ArrayList<>(inventoryItemRepository.findByStoreStoreIdOrderByNameAsc(storeId));
        for (var line : request.lines()) {
            if (line.name() == null || line.name().isBlank() || line.quantity() == null || line.quantity() <= 0) {
                throw new IllegalArgumentException("모든 품목의 이름과 양수 수량을 확인해 주세요.");
            }
            var matches = items.stream().filter(item -> item.getName().trim().equalsIgnoreCase(line.name().trim())).toList();
            if (matches.size() > 1) throw new IllegalArgumentException("같은 이름의 재고가 여러 개입니다: " + line.name());
            InventoryItem item;
            if (matches.isEmpty()) {
                int target = Math.max(line.quantity(), 10);
                item = inventoryItemRepository.save(InventoryItem.builder().store(store).name(line.name().trim())
                        .currentQuantity(0).targetQuantity(target).reorderPoint(Math.max(1, (int) Math.ceil(target * 0.3))).build());
                items.add(item);
            } else {
                item = matches.getFirst();
            }
            int before = item.getCurrentQuantity();
            item.adjustQuantity(line.quantity());
            // Preserve the earliest known expiry until stock is depleted; a new delivery must not hide old stock.
            LocalDate expiry = line.expirationDate();
            if (before > 0 && item.getExpirationDate() != null && (expiry == null || item.getExpirationDate().isBefore(expiry))) {
                expiry = item.getExpirationDate();
            }
            item.updateConfiguration(item.getName(), item.getTargetQuantity(), item.getReorderPoint(), item.getCategory(),
                    line.receivedDate() == null ? LocalDate.now(java.time.ZoneId.of("Asia/Seoul")) : line.receivedDate(), expiry);
            inventoryAdjustmentRepository.save(InventoryAdjustment.builder().inventoryItem(item).actor(store.getOwner())
                    .previousQuantity(before).quantityDelta(line.quantity()).resultingQuantity(item.getCurrentQuantity())
                    .reason("점표 입고 " + request.requestId()).build());
        }
        receipts.save(new com.example.storeflow_back.entity.InventoryReceipt(storeId, request.requestId(), payload));
        inventoryItemRepository.flush();
        return getInventoryItems(memberId, storeId);
    }

    public List<InventoryItemResponse> getInventoryItems(Long memberId, Long storeId) {
        storeService.findAccessibleStore(memberId, storeId);
        return inventoryItemRepository.findByStoreStoreIdOrderByNameAsc(storeId).stream()
                .map(InventoryItemResponse::from)
                .toList();
    }

    public InventoryItemResponse getInventoryItem(Long memberId, Long storeId, Long inventoryItemId) {
        storeService.findAccessibleStore(memberId, storeId);
        return InventoryItemResponse.from(findInventoryItem(storeId, inventoryItemId));
    }

    public List<InventoryAdjustmentResponse> getHistory(Long memberId, Long storeId, Long inventoryItemId) {
        storeService.findAccessibleStore(memberId, storeId);
        findInventoryItem(storeId, inventoryItemId);
        return inventoryAdjustmentRepository.findByInventoryItemInventoryItemIdOrderByCreatedAtDesc(inventoryItemId)
                .stream()
                .map(InventoryAdjustmentResponse::from)
                .toList();
    }

    @Transactional
    public InventoryItemResponse createInventoryItem(Long memberId, Long storeId, CreateInventoryItemRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        InventoryItem item = InventoryItem.builder()
                .store(store)
                .name(request.name().trim())
                .currentQuantity(request.currentQuantity())
                .targetQuantity(request.targetQuantity())
                .reorderPoint(request.reorderPoint())
                .category(findCategory(storeId, request.categoryId()))
                .lastReceivedDate(request.lastReceivedDate())
                .expirationDate(request.expirationDate())
                .build();
        return InventoryItemResponse.from(inventoryItemRepository.save(item));
    }

    @Transactional
    public InventoryItemResponse updateInventoryItem(
            Long memberId,
            Long storeId,
            Long inventoryItemId,
            UpdateInventoryItemRequest request
    ) {
        Store store = findOwnerStore(memberId, storeId);
        InventoryItem item = findInventoryItem(storeId, inventoryItemId);
        ensureCurrentVersion(item, request.version());
        int previousReorderPoint = item.getReorderPoint();
        item.updateConfiguration(request.name().trim(), request.targetQuantity(), request.reorderPoint(),
                findCategory(storeId, request.categoryId()), request.lastReceivedDate(), request.expirationDate());
        inventoryItemRepository.saveAndFlush(item);
        publishLowStockAlert(store, item, item.getCurrentQuantity(), previousReorderPoint);
        return InventoryItemResponse.from(item);
    }

    @Transactional
    public InventoryItemResponse adjustInventoryItem(
            Long memberId,
            Long storeId,
            Long inventoryItemId,
            AdjustInventoryRequest request
    ) {
        Store store = findOwnerStore(memberId, storeId);
        InventoryItem item = findInventoryItem(storeId, inventoryItemId);
        ensureCurrentVersion(item, request.version());
        if (request.quantityDelta() == 0) {
            throw new IllegalArgumentException("Inventory adjustment cannot be zero.");
        }

        int previousQuantity = item.getCurrentQuantity();
        item.adjustQuantity(request.quantityDelta());
        inventoryAdjustmentRepository.save(InventoryAdjustment.builder()
                .inventoryItem(item)
                .actor(store.getOwner())
                .previousQuantity(previousQuantity)
                .quantityDelta(request.quantityDelta())
                .resultingQuantity(item.getCurrentQuantity())
                .reason(request.reason().trim())
                .build());
        inventoryItemRepository.saveAndFlush(item);
        publishLowStockAlert(store, item, previousQuantity, item.getReorderPoint());
        return InventoryItemResponse.from(item);
    }

    @Transactional
    public InventoryItemResponse uploadPhoto(Long memberId, Long storeId, Long inventoryItemId, MultipartFile photo) {
        findOwnerStore(memberId, storeId);
        InventoryItem item = findInventoryItem(storeId, inventoryItemId);
        String previousStorageKey = item.getPhotoStorageKey();
        IssueFileService.StoredFile stored = files.save(List.of(photo)).get(0);
        item.setPhoto(stored.storageKey(), stored.originalName(), stored.contentType(), stored.size());
        inventoryItemRepository.saveAndFlush(item);
        if (previousStorageKey != null) files.deleteAfterCommit(previousStorageKey);
        return InventoryItemResponse.from(item);
    }

    public PhotoDownload downloadPhoto(Long memberId, Long storeId, Long inventoryItemId) {
        storeService.findAccessibleStore(memberId, storeId);
        InventoryItem item = findInventoryItem(storeId, inventoryItemId);
        if (item.getPhotoStorageKey() == null) {
            throw new EntityNotFoundException("Inventory item has no photo.");
        }
        return new PhotoDownload(files.load(item.getPhotoStorageKey()), item.getPhotoContentType());
    }

    @Transactional
    public InventoryItemResponse deletePhoto(Long memberId, Long storeId, Long inventoryItemId) {
        findOwnerStore(memberId, storeId);
        InventoryItem item = findInventoryItem(storeId, inventoryItemId);
        String storageKey = item.getPhotoStorageKey();
        item.clearPhoto();
        inventoryItemRepository.saveAndFlush(item);
        if (storageKey != null) files.deleteAfterCommit(storageKey);
        return InventoryItemResponse.from(item);
    }

    public record PhotoDownload(Resource resource, String contentType) {
    }

    public ReceiptParseResponse parseReceiptText(Long memberId, Long storeId, ParseReceiptTextRequest request) {
        findOwnerStore(memberId, storeId);
        return parseRecognizedReceiptText(request.recognizedText());
    }

    public ReceiptParseResponse scanReceiptPhoto(Long memberId, Long storeId, MultipartFile photo) {
        findOwnerStore(memberId, storeId);
        return parseRecognizedReceiptText(receiptOcrService.extractText(photo));
    }

    private ReceiptParseResponse parseRecognizedReceiptText(String recognizedText) {
        List<ReceiptInventoryCandidate> candidates = recognizedText.lines()
                .map(this::parseReceiptLine)
                .flatMap(List::stream)
                .toList();
        return new ReceiptParseResponse(recognizedText, candidates);
    }

    private List<ReceiptInventoryCandidate> parseReceiptLine(String line) {
        String normalized = line == null ? "" : line.trim().replaceAll("\\s+", " ");
        if (normalized.length() < 2) return List.of();

        List<LocalDate> dates = new ArrayList<>();
        Matcher dateMatcher = DATE_PATTERN.matcher(normalized);
        while (dateMatcher.find()) {
            LocalDate parsed = parseDate(dateMatcher.group(1), dateMatcher.group(2), dateMatcher.group(3));
            if (parsed != null) dates.add(parsed);
        }

        String withoutDates = DATE_PATTERN.matcher(normalized).replaceAll(match -> " ".repeat(match.group().length()));
        Matcher quantityMatcher = QUANTITY_PATTERN.matcher(withoutDates);
        Integer quantity = null;
        int quantityStart = -1;
        int quantityEnd = -1;
        while (quantityMatcher.find()) {

            int value = Integer.parseInt(quantityMatcher.group(1));
            if (value <= 0) continue;
            quantity = value;
            quantityStart = quantityMatcher.start();
            quantityEnd = quantityMatcher.end();
            if (quantityMatcher.group(2) != null) break;
        }
        if (quantity == null) return List.of();

        String name = withoutDates.substring(0, quantityStart)
                .replaceAll("(품명|상품명|제품명|수량|입고|유통기한|소비기한)[:：]?", "")
                .replaceAll("[^0-9A-Za-z가-힣\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        if (name.isBlank()) {
            name = normalized.substring(quantityEnd)
                    .replaceAll(DATE_PATTERN.pattern(), " ")
                    .replaceAll("[^0-9A-Za-z가-힣\\s]", " ")
                    .replaceAll("\\s+", " ")
                    .trim();
        }
        if (name.length() < 2) return List.of();
        if (name.length() > 120) name = name.substring(0, 120).trim();

        LocalDate receivedDate = dates.size() > 1 ? dates.get(0) : LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        LocalDate expirationDate = dates.isEmpty() ? null : dates.get(dates.size() - 1);
        double confidence = Math.min(0.95, 0.45 + (dates.isEmpty() ? 0.0 : 0.25) + 0.1);
        return List.of(new ReceiptInventoryCandidate(name, quantity, receivedDate, expirationDate, normalized, confidence));
    }

    private static LocalDate parseDate(String yearText, String monthText, String dayText) {
        int year = Integer.parseInt(yearText);
        if (year < 100) year += 2000;
        try {
            return LocalDate.of(year, Integer.parseInt(monthText), Integer.parseInt(dayText));
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    // Each subscriber can set their own percent-of-target threshold, so a single quantity
    // change can cross one person's line but not another's. Evaluate the crossing per
    // subscriber and only notify whoever actually just crossed their own threshold.
    private void publishLowStockAlert(Store store, InventoryItem item, int previousQuantity, int previousReorderPoint) {
        if (domainEvents == null) return;
        List<NotificationPreference> subscribers = notificationPreferenceRepository
                .findByStoreStoreIdAndType(store.getStoreId(), "INVENTORY_LOW_STOCK");
        List<Long> crossed = new ArrayList<>();
        for (NotificationPreference subscriber : subscribers) {
            if (!subscriber.isEnabled()) continue;
            int previousThreshold = thresholdQuantity(item.getTargetQuantity(), previousReorderPoint, subscriber.getThresholdPercent());
            int currentThreshold = thresholdQuantity(item.getTargetQuantity(), item.getReorderPoint(), subscriber.getThresholdPercent());
            boolean wasLow = previousQuantity <= previousThreshold;
            boolean isLow = item.getCurrentQuantity() <= currentThreshold;
            if (!wasLow && isLow) crossed.add(subscriber.getMember().getMemberId());
        }
        if (crossed.isEmpty()) return;
        domainEvents.publishEvent(new DomainNotificationEvent(
                "INVENTORY_LOW_STOCK", "재고가 부족합니다", item.getName() + " 재고를 확인해 주세요.",
                "inventory-low:" + item.getInventoryItemId() + ":" + System.currentTimeMillis(),
                null, store.getStoreId(), crossed));
    }

    private static int thresholdQuantity(int targetQuantity, int reorderPoint, Integer thresholdPercent) {
        return thresholdPercent == null
                ? reorderPoint
                : (int) Math.ceil(targetQuantity * thresholdPercent / 100.0);
    }

    public List<InventoryCategoryResponse> getCategories(Long memberId, Long storeId) {
        storeService.findAccessibleStore(memberId, storeId);
        return inventoryCategoryRepository.findByStoreStoreIdOrderByCreatedAtAscCategoryIdAsc(storeId)
                .stream().map(InventoryCategoryResponse::from).toList();
    }

    @Transactional
    public InventoryCategoryResponse createCategory(Long memberId, Long storeId, InventoryCategoryRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        return InventoryCategoryResponse.from(
                inventoryCategoryRepository.save(new InventoryCategory(store, request.name().trim())));
    }

    @Transactional
    public InventoryCategoryResponse updateCategory(Long memberId, Long storeId, Long categoryId, InventoryCategoryRequest request) {
        findOwnerStore(memberId, storeId);
        InventoryCategory category = inventoryCategoryRepository.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Inventory category was not found."));
        category.rename(request.name().trim());
        return InventoryCategoryResponse.from(category);
    }

    @Transactional
    public void deleteCategory(Long memberId, Long storeId, Long categoryId) {
        // Must not load InventoryItems referencing this category into this persistence context —
        // Hibernate's flush-time transient-reference check would throw before the DB's
        // ON DELETE SET NULL runs. Deleting via a fresh (unloaded) reference avoids that.
        findOwnerStore(memberId, storeId);
        inventoryCategoryRepository.delete(
                inventoryCategoryRepository.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                        .orElseThrow(() -> new EntityNotFoundException("Inventory category was not found.")));
    }

    private InventoryCategory findCategory(Long storeId, Long categoryId) {
        if (categoryId == null) return null;
        return inventoryCategoryRepository.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Inventory category was not found."));
    }

    private InventoryItem findInventoryItem(Long storeId, Long inventoryItemId) {
        return inventoryItemRepository.findByInventoryItemIdAndStoreStoreId(inventoryItemId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Inventory item was not found."));
    }

    private Store findOwnerStore(Long memberId, Long storeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("Owner permission is required.");
        }
        return store;
    }

    private void ensureCurrentVersion(InventoryItem item, Long expectedVersion) {
        if (!item.getVersion().equals(expectedVersion)) {
            throw new ObjectOptimisticLockingFailureException(InventoryItem.class, item.getInventoryItemId());
        }
    }
}
