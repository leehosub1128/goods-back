package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.Task;

import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {

    /**
     * 현재 스키마: Task -> Employment -> WorkPlace 로 조인해서 매장별 업무 조회
     */
    @Query("""
        SELECT t
        FROM Task t
        JOIN t.employment e
        JOIN e.workPlace w
        WHERE w.id = :workplaceId
        ORDER BY t.id DESC
    """)
    List<Task> findByWorkplaceId(@Param("workplaceId") Long workplaceId);
}
