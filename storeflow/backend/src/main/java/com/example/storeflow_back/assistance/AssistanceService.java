package com.example.storeflow_back.assistance;

import com.example.storeflow_back.assistance.AssistanceDto.*;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.improvement.*;
import com.example.storeflow_back.repository.IssueRepository;
import com.example.storeflow_back.service.StoreService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import static com.example.storeflow_back.assistance.AssistanceModel.*;

@Service
public class AssistanceService {
    private static final List<IssueStatus> OPEN = List.of(IssueStatus.OPEN, IssueStatus.IN_PROGRESS);
    private final StoreService stores;
    private final IssueRepository issues;
    private final InspectionProposalRepository proposals;
    private final ImprovementService improvements;
    private final AssistanceModel model;
    private final TransactionTemplate tx;

    public AssistanceService(StoreService stores, IssueRepository issues, InspectionProposalRepository proposals,
                             ImprovementService improvements, AssistanceModel model, PlatformTransactionManager manager) {
        this.stores = stores; this.issues = issues; this.proposals = proposals;
        this.improvements = improvements; this.model = model; this.tx = new TransactionTemplate(manager);
    }

    public Result<Draft> draft(Long memberId, Long storeId, DraftRequest input) {
        stores.findAccessibleStore(memberId, storeId);
        var schema = object(Map.of("title", text(), "issueType", Map.of("type", "string", "enum",
                Arrays.stream(IssueType.values()).map(Enum::name).toList()), "priority",
                Map.of("type", "string", "enum", List.of("NORMAL", "HIGH")), "questions", array(text())));
        var response = model.generate(storeId, "보고의 제목(120자 이하), 유형, 긴급도 후보를 작성한다. "
                + "빠진 사실 질문은 최대 2개(각 120자). 본문을 재작성하지 않는다. 불명확한 유형은 OTHER로 한다.",
                Map.of("report", input.content()), schema);
        stores.findAccessibleStore(memberId, storeId);
        try {
            JsonNode value = response.content().orElseThrow();
            String priority = bounded(value, "priority", 10);
            if (!List.of("NORMAL", "HIGH").contains(priority)) throw new IllegalArgumentException();
            List<String> questions = new ArrayList<>();
            if (!value.path("questions").isArray() || value.path("questions").size() > 2) throw new IllegalArgumentException();
            for (JsonNode question : value.path("questions")) questions.add(boundedText(question, 120));
            return new Result<>("AI", "AI 초안입니다. 유형과 긴급도를 확인한 뒤 적용하세요.",
                    new Draft(bounded(value, "title", 120), IssueType.valueOf(bounded(value, "issueType", 30)), priority, questions));
        } catch (RuntimeException invalid) { return new Result<>("ORIGINAL", response.fallbackMessage(), null); }
    }

    public Result<Handover> handover(Long memberId, Long storeId) {
        Handover snapshot = tx.execute(s -> {
            stores.findAccessibleStore(memberId, storeId);
            var rows = issues.findTop100ByStoreStoreIdAndStatusInOrderByCreatedAtAsc(storeId, OPEN).stream()
                    .map(AssistanceService::source).toList();
            long total = issues.countByStoreStoreIdAndStatusIn(storeId, OPEN);
            return new Handover(total, issues.countByStoreStoreIdAndStatusInAndPriority(storeId, OPEN, "HIGH"),
                    issues.countByStoreStoreIdAndStatusInAndAssigneeIsNull(storeId, OPEN), total > rows.size(), rows, List.of());
        });
        if (snapshot.sources().isEmpty()) return new Result<>("ORIGINAL", "인계할 미완료 이슈가 없습니다.", snapshot);
        var schema = object(Map.of("notes", array(object(Map.of("issueId", Map.of("type", "integer"), "note", text())))));
        var summarized = snapshot.sources().stream()
                .sorted(Comparator.comparing((Source s) -> !"HIGH".equals(s.priority())))
                .limit(20).toList();
        var response = model.generate(storeId, "각 이슈의 다음 근무자가 알아야 할 사실을 180자 이하로 요약한다. "
                        + "notes에 입력 issueId를 정확히 한 번씩만 넣는다. 건수·담당자·원인을 추측하지 않는다.",
                payload(summarized), schema);
        stores.findAccessibleStore(memberId, storeId);
        try {
            JsonNode notes = response.content().orElseThrow().path("notes");
            Set<Long> expected = summarized.stream().map(Source::issueId).collect(Collectors.toSet());
            Set<Long> seen = new HashSet<>();
            List<Brief> result = new ArrayList<>();
            if (!notes.isArray()) throw new IllegalArgumentException();
            for (JsonNode note : notes) {
                long id = id(note.path("issueId"));
                if (!expected.contains(id) || !seen.add(id)) throw new IllegalArgumentException();
                result.add(new Brief(id, bounded(note, "note", 180)));
            }
            if (!seen.equals(expected)) throw new IllegalArgumentException();
            return new Result<>("AI", "AI 교대 브리핑 · 긴급 우선 최대 20건을 요약합니다. 나머지는 원본이며 담당과 건수는 서버 기록 기준입니다.",
                    new Handover(snapshot.totalOpen(), snapshot.urgent(), snapshot.unassigned(), snapshot.truncated(), snapshot.sources(), result));
        } catch (RuntimeException invalid) { return new Result<>("ORIGINAL", response.fallbackMessage(), snapshot); }
    }

    public Result<Review> review(Long memberId, Long storeId) {
        LocalDateTime to = LocalDateTime.now(ZoneId.of("Asia/Seoul"));
        LocalDateTime from = to.minusDays(30);
        Review snapshot = tx.execute(s -> {
            stores.findOwnerStore(memberId, storeId);
            var rows = issues.findTop100ByStoreStoreIdAndCreatedAtGreaterThanEqualOrderByCreatedAtDesc(storeId, from)
                    .stream().map(AssistanceService::source).toList();
            return new Review(from, to, issues.countByStoreStoreIdAndCreatedAtGreaterThanEqual(storeId, from) > rows.size(), rows, List.of());
        });
        if (snapshot.sources().size() < 3) return new Result<>("ORIGINAL", "최근 30일 기록이 3건 이상 쌓이면 반복 후보를 찾습니다.", snapshot);
        var schema = object(Map.of("groups", array(object(Map.of("title", text(), "task", text(),
                "issueIds", array(Map.of("type", "integer")))))));
        var response = model.generate(storeId, "같은 설비·품목의 같은 문제가 반복된 후보만 최대 5개 묶는다. "
                + "같은 유형이라는 이유만으로 묶지 않는다. 3개 이상의 서로 다른 근거 issueId가 필요하고 그룹 간 중복은 금지한다. "
                + "확신 없으면 groups 빈 배열. title 120자, task는 안전한 관찰·확인 점검 항목 200자 이하. "
                + "인과·직원 책임 판단, 빈도 숫자·기간을 생성하지 않는다.", payload(snapshot.sources()), schema);
        List<InspectionProposal> candidates = new ArrayList<>();
        try {
            JsonNode groups = response.content().orElseThrow().path("groups");
            if (!groups.isArray() || groups.size() > 5) throw new IllegalArgumentException();
            Set<Long> allowed = snapshot.sources().stream().map(Source::issueId).collect(Collectors.toSet());
            Set<Long> used = new HashSet<>();
            for (JsonNode group : groups) {
                JsonNode ids = group.path("issueIds");
                if (!ids.isArray() || ids.size() < 3 || ids.size() > 100) throw new IllegalArgumentException();
                List<Long> evidence = new ArrayList<>();
                for (JsonNode item : ids) {
                    long id = id(item);
                    if (!allowed.contains(id) || !used.add(id)) throw new IllegalArgumentException();
                    evidence.add(id);
                }
                candidates.add(new InspectionProposal(storeId, bounded(group, "title", 120), bounded(group, "task", 200),
                        evidence.stream().map(String::valueOf).collect(Collectors.joining(","))));
            }
        } catch (RuntimeException invalid) {
            stores.findOwnerStore(memberId, storeId);
            return new Result<>("ORIGINAL", response.fallbackMessage(), snapshot);
        }
        List<Proposal> saved = tx.execute(s -> {
            stores.findOwnerStore(memberId, storeId);
            // Revalidate all evidence after inference; the store may have changed during the network call.
            for (var candidate : candidates) for (long id : evidence(candidate)) requireSource(storeId, id);
            return proposals.saveAll(candidates).stream().map(AssistanceService::proposal).toList();
        });
        return new Result<>("AI", saved.isEmpty() ? "반복으로 묶을 충분한 근거를 찾지 못했습니다." : "AI 반복 후보입니다. 원본 근거를 확인한 뒤 승인하세요.",
                new Review(from, to, snapshot.truncated(), snapshot.sources(), saved));
    }

    public List<Proposal> saved(Long memberId, Long storeId) {
        return tx.execute(s -> {
            stores.findOwnerStore(memberId, storeId);
            return proposals.findTop20ByStoreIdOrderByCreatedAtDesc(storeId).stream().map(AssistanceService::proposal).toList();
        });
    }

    public Proposal approve(Long memberId, Long storeId, Long proposalId) {
        return tx.execute(s -> {
            stores.findOwnerStore(memberId, storeId);
            InspectionProposal candidate = proposals.findByProposalIdAndStoreId(proposalId, storeId)
                    .orElseThrow(() -> new EntityNotFoundException("점검 제안을 찾을 수 없습니다."));
            if (candidate.getTemplateId() != null) return proposal(candidate);
            if (candidate.getCreatedAt().isBefore(LocalDateTime.now(ZoneId.of("Asia/Seoul")).minusDays(1)))
                throw new IllegalArgumentException("제안이 만료되었습니다. 최근 기록으로 다시 분석해 주세요.");
            for (long id : evidence(candidate)) requireSource(storeId, id);
            var template = improvements.createTemplate(memberId, storeId,
                    new ImprovementChecklist.CreateTemplateRequest(candidate.getTitle(), List.of(candidate.getTask())));
            candidate.approve(template.templateId(), memberId);
            return proposal(candidate);
        });
    }

    private void requireSource(Long storeId, Long id) {
        issues.findByIssueIdAndStoreStoreId(id, storeId).orElseThrow(
                () -> new IllegalArgumentException("근거 이슈가 변경 또는 삭제되었습니다. 다시 분석해 주세요."));
    }
    private static List<Long> evidence(InspectionProposal p) {
        return Arrays.stream(p.getEvidence().split(",")).map(Long::valueOf).toList();
    }
    private static Proposal proposal(InspectionProposal p) {
        List<Long> ids = evidence(p);
        return new Proposal(p.getProposalId(), p.getTitle(), p.getTask(), ids, ids.size(), p.getTemplateId());
    }
    private static Source source(Issue i) {
        return new Source(i.getIssueId(), i.getTitle(), i.getContent(), i.getIssueType(), i.getStatus(), i.getPriority(),
                i.getAssignee() == null ? null : i.getAssignee().getMemberId(),
                i.getAssignee() == null ? null : i.getAssignee().getName(), i.getProcessingResult(), i.getCreatedAt());
    }
    private static List<Map<String, Object>> payload(List<Source> sources) {
        // IDs are local evidence keys; no employee names, credentials, or photos leave the server.
        return sources.stream().map(s -> Map.<String, Object>of("issueId", s.issueId(), "title", s.title(),
                "content", s.content().substring(0, Math.min(s.content().length(), 300)), "type", s.issueType().name(),
                "status", s.status().name(), "result", s.processingResult() == null ? "" : s.processingResult()
                        .substring(0, Math.min(s.processingResult().length(), 300)))).toList();
    }
    private static long id(JsonNode value) {
        if (!value.isIntegralNumber() || !value.canConvertToLong() || value.asLong() <= 0) throw new IllegalArgumentException();
        return value.asLong();
    }
    private static String bounded(JsonNode node, String field, int max) { return boundedText(node.path(field), max); }
    private static String boundedText(JsonNode value, int max) {
        if (!value.isTextual() || value.asText().isBlank() || value.asText().length() > max) throw new IllegalArgumentException();
        return value.asText().trim();
    }
}
