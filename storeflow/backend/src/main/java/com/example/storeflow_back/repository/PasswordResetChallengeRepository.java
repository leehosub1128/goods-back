package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.PasswordResetChallenge;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PasswordResetChallengeRepository extends JpaRepository<PasswordResetChallenge, String> {
    Optional<PasswordResetChallenge> findFirstByMemberIdOrderByCreatedAtDesc(Long memberId);

    void deleteByMemberId(Long memberId);

    @Query("select c.memberId from PasswordResetChallenge c where c.id = :id")
    Optional<Long> findMemberId(@Param("id") String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from PasswordResetChallenge c where c.id = :id")
    Optional<PasswordResetChallenge> lockById(@Param("id") String id);
}
