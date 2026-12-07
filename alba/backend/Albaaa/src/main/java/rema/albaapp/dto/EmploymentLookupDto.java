package rema.albaapp.dto;

import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class EmploymentLookupDto {
    private Long employmentId;
    private Long memberId;
    private String memberName;
}
