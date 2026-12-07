package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.SignupEmailVerification;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface SignupEmailVerificationRepository extends JpaRepository<SignupEmailVerification, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from SignupEmailVerification v where v.email = :email")
    Optional<SignupEmailVerification> lockByEmail(@Param("email") String email);
}
