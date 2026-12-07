package rema.albaapp.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PayrollOptionDto {
    private boolean includeHolidayPay;   // 주휴수당 포함 여부
    private boolean includeTax;          // 세금 공제 여부
    private boolean includeInsurance;    // 4대보험 공제 여부
}
