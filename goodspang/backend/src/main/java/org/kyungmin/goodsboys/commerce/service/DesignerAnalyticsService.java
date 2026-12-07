package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.DesignerDailyStat.EventType;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional("commerceTransactionManager")
public class DesignerAnalyticsService {
    private final DesignerDailyStatRepository stats;
    private final MemberRepository members;
    private final CustomProductRepository products;
    private final AiDesignDocumentRepository designs;
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");
    public record Popular(String type, String targetId, long count) {}
    public record Summary(int days, Map<String, Long> totals, List<Popular> popular) {}

    public void record(Long designerId, EventType type, String targetId, Long viewerId) {
        if (type == null || type == EventType.FOLLOW || targetId == null || targetId.length() > 255)
            throw new IllegalArgumentException("집계 이벤트가 올바르지 않습니다.");
        if (!members.existsById(designerId)) throw new IllegalArgumentException("디자이너가 없습니다.");
        boolean valid = switch (type) {
            case STORE_VIEW -> targetId.equals(designerId.toString());
            case DESIGN_CLICK -> designs.findById(targetId).map(d -> d.getMemberId().equals(designerId)).orElse(false);
            case PRODUCT_CLICK -> {
                try {
                    Long productId = Long.valueOf(targetId);
                    yield products.findByPublishedProductId(productId).map(p -> p.getMember().getMemberId().equals(designerId)).orElse(false)
                            || designs.existsByMemberIdAndProductId(designerId, productId);
                } catch (NumberFormatException e) { yield false; }
            }
            default -> false;
        };
        if (!valid) throw new IllegalArgumentException("디자이너의 콘텐츠가 아닙니다.");
        if (!designerId.equals(viewerId)) increment(designerId, type, targetId);
    }
    public void follow(Long designerId) { increment(designerId, EventType.FOLLOW, designerId.toString()); }
    private void increment(Long id, EventType type, String target) {
        stats.increment(id, LocalDate.now(ZONE), type.name(), target);
    }
    @Transactional(value = "commerceTransactionManager", readOnly = true)
    public Summary summary(Long id, int days) {
        if (days < 1 || days > 90) throw new IllegalArgumentException("조회 기간은 1~90일입니다.");
        LocalDate since = LocalDate.now(ZONE).minusDays(days - 1L);
        Map<String, Long> totals = new LinkedHashMap<>();
        for (EventType type : EventType.values()) totals.put(type.name(), 0L);
        stats.totals(id, since).forEach(r -> totals.put(r[0].toString(), ((Number) r[1]).longValue()));
        return new Summary(days, totals, stats.popular(id, since, List.of(EventType.PRODUCT_CLICK, EventType.DESIGN_CLICK), PageRequest.of(0, 10)).stream()
                .map(r -> new Popular(r[0].toString(), (String) r[1], ((Number) r[2]).longValue())).toList());
    }
    @Scheduled(cron = "0 10 3 * * *", zone = "Asia/Seoul")
    public void purge() { stats.deleteByStatDateBefore(LocalDate.now(ZONE).minusDays(89)); }
}
