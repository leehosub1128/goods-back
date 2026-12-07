package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import rema.albaapp.entity.Attendance;

import java.time.LocalDate;
import java.util.Optional;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    boolean existsByMember_IdAndWorkDate(Long memberId, LocalDate workDate);

    // 아직 퇴근 안 한 출근 기록(가장 최근) 찾기
    Optional<Attendance> findTopByMember_IdAndWorkPlace_IdAndCheckOutAtIsNullOrderByCheckInAtDesc(
            Long memberId,
            Long workPlaceId
    );
}
