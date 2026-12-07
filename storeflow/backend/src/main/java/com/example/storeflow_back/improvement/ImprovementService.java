package com.example.storeflow_back.improvement;

import com.example.storeflow_back.analytics.AnalyticsResponse;
import com.example.storeflow_back.analytics.AnalyticsService;
import com.example.storeflow_back.entity.InventoryItem;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.repository.InventoryItemRepository;
import com.example.storeflow_back.repository.WorkforceRequestRepository;
import com.example.storeflow_back.service.StoreService;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ImprovementService {
    private static final byte[] UTF8_BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};

    private final AnalyticsService analytics;
    private final InventoryItemRepository inventory;
    private final WorkforceRequestRepository requests;
    private final ImprovementRepository repository;
    private final StoreService stores;
    private final Clock clock;
    @Autowired
    private ApplicationEventPublisher domainEvents;

    @Autowired
    public ImprovementService(
            AnalyticsService analytics,
            InventoryItemRepository inventory,
            WorkforceRequestRepository requests,
            ImprovementRepository repository,
            StoreService stores
    ) {
        this(analytics, inventory, requests, repository, stores, Clock.systemUTC());
    }

    ImprovementService(
            AnalyticsService analytics,
            InventoryItemRepository inventory,
            WorkforceRequestRepository requests,
            ImprovementRepository repository,
            StoreService stores,
            Clock clock
    ) {
        this.analytics = analytics;
        this.inventory = inventory;
        this.requests = requests;
        this.repository = repository;
        this.stores = stores;
        this.clock = clock;
    }

    public ImprovementReport recommendations(
            Long memberId,
            Long storeId,
            LocalDate from,
            LocalDate to
    ) {
        AnalyticsResponse current = analytics.getIssueAnalytics(memberId, storeId, from, to);
        AnalyticsResponse previous = analytics.getIssueAnalytics(
                memberId, storeId, current.previousFrom(), current.previousTo());
        List<InventoryItem> lowStock = inventory.findByStoreStoreIdOrderByNameAsc(storeId).stream()
                .filter(item -> item.getCurrentQuantity() <= item.getReorderPoint())
                .toList();
        long pending = requests.findByStoreStoreIdOrderByCreatedAtDesc(storeId).stream()
                .filter(request -> request.getStatus() == WorkforceRequestStatus.PENDING)
                .count();
        List<ImprovementReport.Recommendation> recommendations = buildRecommendations(
                current, previous, lowStock, pending);
        return new ImprovementReport(
                new ImprovementReport.Inputs(from, to),
                new ImprovementReport.Aggregates(
                        current.totalCount(), current.previousTotalCount(), lowStock.size(), pending),
                recommendations,
                Instant.now(clock));
    }

    public byte[] csv(Long memberId, Long storeId, LocalDate from, LocalDate to) {
        ImprovementReport report = recommendations(memberId, storeId, from, to);
        StringBuilder csv = new StringBuilder("section,key,value,code,title,description\r\n");
        row(csv, "input", "from", report.inputs().from(), "", "", "");
        row(csv, "input", "to", report.inputs().to(), "", "", "");
        row(csv, "aggregate", "totalIssues", report.aggregates().totalIssues(), "", "", "");
        row(csv, "aggregate", "previousIssues", report.aggregates().previousIssues(), "", "", "");
        row(csv, "aggregate", "lowStockItems", report.aggregates().lowStockItems(), "", "", "");
        row(csv, "aggregate", "pendingRequests", report.aggregates().pendingRequests(), "", "", "");
        for (ImprovementReport.Recommendation recommendation : report.recommendations()) {
            row(csv, "recommendation", "", "", recommendation.code(),
                    recommendation.title(), recommendation.description());
        }
        row(csv, "metadata", "generatedAt", report.generatedAt(), "", "", "");
        byte[] content = csv.toString().getBytes(StandardCharsets.UTF_8);
        byte[] result = new byte[UTF8_BOM.length + content.length];
        System.arraycopy(UTF8_BOM, 0, result, 0, UTF8_BOM.length);
        System.arraycopy(content, 0, result, UTF8_BOM.length, content.length);
        return result;
    }

    /** The owner sees every assignment in the store; staff see only their own. */
    @Transactional(readOnly = true)
    public List<ImprovementChecklist.Assignment> assignments(Long memberId, Long storeId) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        boolean owner = store.getOwner().getMemberId().equals(memberId);
        return repository.findAssignments(storeId, owner ? null : memberId, clock);
    }

    @Transactional
    public ImprovementChecklist.Template createTemplate(
            Long memberId,
            Long storeId,
            ImprovementChecklist.CreateTemplateRequest request
    ) {
        requireOwner(memberId, storeId);
        return repository.createTemplate(
                storeId,
                memberId,
                request.title().trim(),
                request.tasks().stream().map(String::trim).toList(),
                clock);
    }

    @Transactional
    public ImprovementChecklist.Assignment assign(
            Long memberId,
            Long storeId,
            Long templateId,
            ImprovementChecklist.AssignRequest request
    ) {
        requireOwner(memberId, storeId);
        ImprovementChecklist.Assignment assignment =
                repository.assign(
                        storeId, templateId, request.assigneeMemberId(), memberId, request.repeatOrDefault(), clock);
        if (domainEvents != null) {
            domainEvents.publishEvent(new DomainNotificationEvent(
                    "CHECKLIST_ASSIGNED", "체크리스트가 배정되었습니다", assignment.templateTitle(),
                    "checklist-assigned:" + assignment.assignmentId(), memberId, storeId,
                    List.of(assignment.assigneeMemberId())
            ));
        }
        return assignment;
    }

    @Transactional
    public ImprovementChecklist.Assignment complete(
            Long memberId,
            Long storeId,
            Long assignmentId,
            Long taskId
    ) {
        stores.findAccessibleStore(memberId, storeId);
        ImprovementRepository.TaskAccess access = repository.taskAccess(storeId, assignmentId, taskId);
        if (!memberId.equals(access.assigneeMemberId()) && !memberId.equals(access.ownerMemberId())) {
            throw new AccessDeniedException("체크리스트 담당자만 완료할 수 있습니다.");
        }
        return repository.complete(storeId, assignmentId, taskId, memberId, clock);
    }

    private List<ImprovementReport.Recommendation> buildRecommendations(
            AnalyticsResponse current,
            AnalyticsResponse previous,
            List<InventoryItem> lowStock,
            long pending
    ) {
        List<ImprovementReport.Recommendation> result = new ArrayList<>();
        current.repeats().stream().findFirst().ifPresent(repeat -> result.add(recommendation(
                "REPEAT_ISSUE", "반복 이슈 점검",
                "%s/%s %s 이슈가 %d회 반복되었습니다.".formatted(
                        repeat.type(), repeat.dimension(), repeat.key(), repeat.count()))));

        Map<IssueType, Long> previousCounts = previous.typeRatios().stream()
                .collect(Collectors.toMap(AnalyticsResponse.TypeRatio::type, AnalyticsResponse.TypeRatio::count));
        current.typeRatios().stream()
                .filter(type -> type.count() > previousCounts.getOrDefault(type.type(), 0L))
                .max(Comparator.comparingLong((AnalyticsResponse.TypeRatio type) ->
                                type.count() - previousCounts.getOrDefault(type.type(), 0L))
                        .thenComparing(AnalyticsResponse.TypeRatio::type))
                .ifPresent(type -> result.add(recommendation(
                        "RISING_ISSUE_TYPE", "증가 이슈 유형 점검",
                        "%s 이슈가 이전 기간보다 %d건 증가했습니다.".formatted(
                                type.type(), type.count() - previousCounts.getOrDefault(type.type(), 0L)))));

        if (current.topFourHourWindow() != null && current.topFourHourWindow().count() >= 3) {
            AnalyticsResponse.FourHourWindow window = current.topFourHourWindow();
            result.add(recommendation("CONCENTRATED_TIME", "집중 시간대 점검",
                    "%02d시~%02d시에 이슈가 %d건 집중되었습니다.".formatted(
                            window.startHour(), window.endHour(), window.count())));
        }
        if (!lowStock.isEmpty()) {
            result.add(recommendation("LOW_STOCK", "재고 보충 점검",
                    "재주문 기준 이하 품목이 %d개입니다.".formatted(lowStock.size())));
        }
        if (pending > 0) {
            result.add(recommendation("PENDING_REQUEST", "대기 요청 처리",
                    "처리 대기 중인 근무 요청이 %d건입니다.".formatted(pending)));
        }
        if (result.isEmpty() && current.totalCount() == 0 && lowStock.isEmpty() && pending == 0) {
            result.add(recommendation("DATA_INSUFFICIENT", "데이터 부족",
                    "선택한 기간에 분석할 데이터가 부족합니다."));
        }
        return List.copyOf(result);
    }

    private void requireOwner(Long memberId, Long storeId) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("사장 권한이 필요합니다.");
        }
    }

    private ImprovementReport.Recommendation recommendation(String code, String title, String description) {
        return new ImprovementReport.Recommendation(code, title, description);
    }

    private void row(StringBuilder csv, Object... values) {
        csv.append(java.util.Arrays.stream(values)
                .map(String::valueOf)
                .map(this::csvCell)
                .collect(Collectors.joining(",")))
                .append("\r\n");
    }

    private String csvCell(String value) {
        if (value.contains(",") || value.contains("\"") || value.contains("\r") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
