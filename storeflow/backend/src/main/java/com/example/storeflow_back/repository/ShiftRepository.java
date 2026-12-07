package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Shift;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ShiftRepository extends JpaRepository<Shift, Long> {

    @org.springframework.data.jpa.repository.Query("""
            select s from Shift s left join s.substituteMember substitute where s.workDate = :date and s.store.deleted = false and
            ((s.status <> com.example.storeflow_back.entity.ShiftStatus.SUBSTITUTE_ASSIGNED and s.member.memberId = :memberId)
              or (s.status = com.example.storeflow_back.entity.ShiftStatus.SUBSTITUTE_ASSIGNED and substitute.memberId = :memberId))
            """)
    List<Shift> findWorkingShifts(Long memberId, LocalDate date);

    List<Shift> findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(
            Long storeId, LocalDate from, LocalDate to);

    List<Shift> findByStoreStoreIdAndMemberMemberIdAndWorkDate(Long storeId, Long memberId, LocalDate workDate);

    Optional<Shift> findByShiftIdAndStoreStoreId(Long shiftId, Long storeId);
}
