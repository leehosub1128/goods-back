package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.EmploymentDto;
import rema.albaapp.dto.PayrollOptionDto;
import rema.albaapp.entity.Employment;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.service.PayrollService;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/payroll")
public class PayrollController {

    private final PayrollService payrollService;
    private final EmploymentRepository employmentRepository;

    /**
     * 선택 옵션 포함 급여 계산 API
     * 예: POST /api/payroll/calculate?memberId=1
     * Body(JSON):
     * {
     *   "includeHolidayPay": true,
     *   "includeTax": false,
     *   "includeInsurance": true
     * }
     */
    @PostMapping("/calculate")
    public ResponseEntity<Double> calculatePayroll(
            @RequestParam Long memberId,
            @RequestBody PayrollOptionDto option) {

        double totalWage = payrollService.calculateMonthlyWage(memberId, option);
        return ResponseEntity.ok(totalWage);
    }

    /**
     * Employment 등록 (테스트용)
     */
    @PostMapping("/employment")
    public ResponseEntity<?> createEmployment(@RequestBody EmploymentDto dto) {
        Employment emp = Employment.builder()
                .hourlyWage(dto.getHourlyWage())
                .applyTax(dto.isApplyTax())
                .applyInsurance(dto.isApplyInsurance())
                .applyHolidayPay(dto.isApplyHolidayPay())
                .build();

        employmentRepository.save(emp);
        return ResponseEntity.ok("등록 완료");
    }
}
