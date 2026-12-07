package rema.albaapp.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmploymentDto {
    private double hourlyWage;
    private boolean applyTax;
    private boolean applyInsurance;
    private boolean applyHolidayPay;
}
