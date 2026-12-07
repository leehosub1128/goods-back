package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Attendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    List<Attendance> findByStoreStoreIdOrderByRecordedAtDesc(Long storeId);

    List<Attendance> findByStoreStoreIdAndMemberMemberIdOrderByRecordedAtDesc(Long storeId, Long memberId);

    Optional<Attendance> findByAttendanceIdAndStoreStoreId(Long attendanceId, Long storeId);

    @Query("""
            select attendance from Attendance attendance
            where attendance.store.storeId = :storeId
              and attendance.member.memberId = :memberId
              and attendance.eventDay = :eventDay
            order by attendance.recordedAt
            """)
    List<Attendance> findShiftForUpdate(
            @Param("storeId") Long storeId,
            @Param("memberId") Long memberId,
            @Param("eventDay") LocalDate eventDay
    );
}
