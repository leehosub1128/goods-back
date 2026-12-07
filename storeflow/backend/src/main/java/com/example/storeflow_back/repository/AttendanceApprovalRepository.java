package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.AttendanceApproval;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AttendanceApprovalRepository extends JpaRepository<AttendanceApproval, Long> {

    boolean existsByStoreStoreIdAndMemberMemberIdAndWorkDate(Long storeId, Long memberId, LocalDate workDate);

    List<AttendanceApproval> findByStoreStoreIdAndWorkDateBetweenOrderByWorkDate(
            Long storeId,
            LocalDate from,
            LocalDate to
    );
}
