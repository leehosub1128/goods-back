package rema.albaapp.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class JoinWorkplaceRequest {
    @NotBlank(message = "코드를 입력하세요")
    private String code;
}
