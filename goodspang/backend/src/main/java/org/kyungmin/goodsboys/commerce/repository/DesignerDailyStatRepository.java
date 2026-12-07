package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.DesignerDailyStat;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;

public interface DesignerDailyStatRepository extends JpaRepository<DesignerDailyStat, Long> {
    @Modifying
    @Query(value = """
        insert into designer_daily_stat (designer_id, stat_date, event_type, target_id, event_count)
        values (:designer, :day, :type, :target, 1)
        on conflict (designer_id, stat_date, event_type, target_id)
        do update set event_count = designer_daily_stat.event_count + 1
        """, nativeQuery = true)
    void increment(@Param("designer") Long designer, @Param("day") LocalDate day,
                   @Param("type") String type, @Param("target") String target);
    @Query("select s.eventType, sum(s.eventCount) from DesignerDailyStat s where s.designerId = :id and s.statDate >= :since group by s.eventType")
    List<Object[]> totals(@Param("id") Long id, @Param("since") LocalDate since);
    @Query("select s.eventType, s.targetId, sum(s.eventCount) from DesignerDailyStat s where s.designerId = :id and s.statDate >= :since and s.eventType in :types group by s.eventType, s.targetId order by sum(s.eventCount) desc")
    List<Object[]> popular(@Param("id") Long id, @Param("since") LocalDate since, @Param("types") List<DesignerDailyStat.EventType> types, org.springframework.data.domain.Pageable pageable);
    long deleteByStatDateBefore(LocalDate day);
}
