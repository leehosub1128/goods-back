package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.Member;
import java.util.List;
import java.util.Optional;

public interface MemberRepository extends JpaRepository<Member, Long> {

    Optional<Member> findByUserId(String userId);
    Optional<Member> findByEmail(String email);
    Optional<Member> findByNameAndEmailAndPhoneNumber(String name, String email, String phoneNumber);

    // 비밀번호 찾기 / 검증용
    Optional<Member> findByUserIdAndEmail(String userId, String email);
    boolean existsByUserIdAndEmail(String userId, String email);

    boolean existsByUserId(String userId);
    boolean existsByEmail(String email);
    boolean existsByPhoneNumber(String phoneNumber);
    long countByWorkPlace_Id(Long workPlaceId);
    @Query("""
        SELECT m
        FROM Member m
        JOIN m.workPlace w
        WHERE w.id = :workplaceId
    """)
    List<Member> findByWorkPlaceId(@Param("workplaceId") Long workplaceId);
}

