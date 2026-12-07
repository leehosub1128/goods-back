package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import rema.albaapp.entity.TaskAssignment;

import java.util.List;

public interface TaskAssignmentRepository extends JpaRepository<TaskAssignment, Long> {

    List<TaskAssignment> findByEmploymentId(Long employmentId);

    List<TaskAssignment> findByEmployment_Member_IdAndEmployment_WorkPlace_Id(Long memberId, Long workplaceId);

    /** 한 업무 = 한 알바 강제용 체크 */
    boolean existsByTask_Id(Long taskId);

    /** 여러 업무의 배정을 한 번에 로드 */
    List<TaskAssignment> findByTask_IdIn(List<Long> taskIds);

    /** 업무 삭제 시 배정 먼저 제거 */
    void deleteByTask_Id(Long taskId);
}
