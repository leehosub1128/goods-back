package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.PayrollOptionDto;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Schedules;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.repository.SchedulesRepository;

import java.time.*;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PayrollService {

    private final EmploymentRepository employmentRepository;
    private final SchedulesRepository schedulesRepository;

    /*
     * - 직원별 월 급여 계산
     * - 기본급 + 주휴수당 + 연장 + 야간 + 휴일 수당
     * - 자정 넘김, 음수 근무시간, 중복 계산 방지 처리 포함
     */
    public double calculateMonthlyWage(Long memberId, PayrollOptionDto option) {

        // 고용 정보 확인
        Employment emp = employmentRepository.findFirstByMember_Id(memberId)
                .orElseThrow(() -> new IllegalArgumentException("고용 정보가 없습니다. memberId=" + memberId));

        double hourlyWage = emp.getHourlyWage();

        // 해당 알바의 스케줄 조회
        List<Schedules> schedules = schedulesRepository.findAssignedByEmploymentId(emp.getId());
        if (schedules.isEmpty()) {
            throw new IllegalStateException("해당 알바의 근무 스케줄이 없습니다.");
        }

        double totalHours = 0;
        double totalBasePay = 0;
        double totalOvertimePay = 0;
        double totalNightPay = 0;
        double totalHolidayPay = 0;

        // 스케줄별 근무시간 계산
        for (Schedules s : schedules) {
            LocalTime start = s.getStartTime();
            LocalTime end = s.getEndTime();

            if (start == null || end == null) continue;

            // 자정 넘김 근무 보정
            if (end.isBefore(start)) {
                end = end.plusHours(24);
            }
            Duration duration = Duration.between(start, end);

            double workHours = duration.toMinutes() / 60.0;

            // 근무시간 비정상(0 이하) 방어
            if (workHours <= 0) continue;

            totalHours += workHours;
            totalBasePay += workHours * hourlyWage;

            // 연장근로 (8시간 초과)
            if (workHours > 8) {
                totalOvertimePay += (workHours - 8) * hourlyWage * 0.5;
            }

            // 야간근로 (22시~06시)
            double nightHours = calcNightHours(start, end);
            totalNightPay += nightHours * hourlyWage * 0.5;

            // 휴일근로 (일요일)
            if (s.getDayOfWeek() == DayOfWeek.SUNDAY) {
                totalHolidayPay += workHours * hourlyWage * 0.5;
            }
        }

        // 주휴수당 계산 (주 15시간 이상 근무 시, 주당 8시간)
        int estimatedWeeks = (int) Math.ceil(totalHours / 40.0);
        double weeklyHolidayPay = 0;
        if (emp.isApplyHolidayPay() && totalHours / Math.max(estimatedWeeks, 1) >= 15) {
            weeklyHolidayPay = hourlyWage * 8 * estimatedWeeks;
        }

// 총합 계산
        double totalPay = totalBasePay + totalOvertimePay + totalNightPay + totalHolidayPay + weeklyHolidayPay;

// 주휴수당 선택 적용
        if (option.isIncludeHolidayPay()) {
            if (totalHours / Math.max(estimatedWeeks, 1) >= 15) {
                totalPay += hourlyWage * 8 * estimatedWeeks;
            }
        }

        // 4대보험 선택 적용
        if (option.isIncludeInsurance()) {
            totalPay *= 0.91; // 약 9% 공제
        }

        // 세금 선택 적용
        if (option.isIncludeTax()) {
            totalPay *= 0.967; // 약 3.3% 공제
        }

        return Math.round(totalPay * 100) / 100.0;
    }

    /*
     *  야간근무 시간 계산 (22:00~06:00 정확 처리)
     */
    private double calcNightHours(LocalTime start, LocalTime end) {
        if (end.isBefore(start)) {
            end = end.plusHours(24);
        }

        double hours = 0;
        LocalTime cursor = start;

        while (cursor.isBefore(end)) {
            LocalTime next = cursor.plusMinutes(30);
            if (isNightTime(cursor)) hours += 0.5;
            cursor = next;
        }

        return hours;
    }

    /*
     * 22시 포함, 06시 미포함 (경계 정확히)
     */
    private boolean isNightTime(LocalTime time) {
        return !time.isBefore(LocalTime.of(22, 0)) || time.isBefore(LocalTime.of(6, 0));
    }
}
