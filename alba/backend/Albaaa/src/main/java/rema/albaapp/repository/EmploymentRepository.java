package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Member;

import java.util.List;
import java.util.Optional;

public interface EmploymentRepository extends JpaRepository<Employment, Long> {
    @Query("""
        SELECT e
        FROM Employment e
        JOIN e.workPlace w
        WHERE w.id = :workplaceId
    """)
    List<Employment> findByWorkPlaceId(@Param("workplaceId") Long workplaceId);
    boolean existsByMember_IdAndWorkPlace_Id(Long memberId, Long workPlaceId);
    Optional<Employment> findByMember_IdAndWorkPlace_Id(Long memberId, Long workPlaceId);
    Optional<Employment> findFirstByMember_Id(Long memberId);
    List<Employment> findByMember(Member member);


    /** 안전 삭제용: 해당 매장의 Employment 전부 제거 */
    @Modifying
    @Query("delete from Employment e where e.workPlace.id = :workplaceId")
    void deleteByWorkPlaceId(@Param("workplaceId") Long workplaceId);
}