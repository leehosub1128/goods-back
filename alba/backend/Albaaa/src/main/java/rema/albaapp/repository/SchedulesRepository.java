package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.Schedules;

import java.time.DayOfWeek;
import java.util.List;

public interface SchedulesRepository extends JpaRepository<Schedules, Long> {

    // 매장 전체 일정 보기 (사장용)
    @Query("""
        SELECT s
        FROM Schedules s
        JOIN s.workPlace w
        WHERE w.id = :workplaceId
    """)
    List<Schedules> findByWorkPlace_Id(@Param("workplaceId") Long workplaceId);

    // 특정 알바 근무 보기 (급여 계산용)
    @Query("""
        SELECT s
        FROM Schedules s
        JOIN s.assignedEmployment e
        WHERE e.id = :employmentId
    """)
    List<Schedules> findAssignedByEmploymentId(@Param("employmentId") Long employmentId);

    // 특정 요일 + 매장 조회 (프론트에서 반드시 필요)
    List<Schedules> findByWorkPlace_IdAndDayOfWeek(Long workplaceId, DayOfWeek dayOfWeek);
}
