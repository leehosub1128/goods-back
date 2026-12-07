package rema.albaapp.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class EmploymentAddRequest {
    private Long memberId;
    private Long workplaceId;
}