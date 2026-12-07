package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Member;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MemberRepository extends JpaRepository<Member, Long> {

    boolean existsByLoginId(String loginId);

    boolean existsByEmail(String email);

    Optional<Member> findByLoginId(String loginId);

    Optional<Member> findByEmailIgnoreCase(String email);

    // Row lock on a row that always exists, used as a portable per-member mutex
    // (e.g. serializing concurrent attendance clock-ins) instead of a database-specific
    // advisory lock function.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM Member m WHERE m.memberId = :memberId")
    Optional<Member> lockById(@Param("memberId") Long memberId);
}
