package rema.albaapp.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor

public class WorkPlaceDto {
    private Long id;
    @NotBlank(message ="매장이름 입력 안함")
    private String name;

    @NotBlank(message="주소 입력 안함")
    private String address;

    @NotBlank(message = "사업자 번호 입력안함")
    private String businessnumber;

    @NotBlank(message = "영업시간 입력 안함")
    private String businesshour;

    @NotBlank(message = "사업자 전화번호 입력안함")
    private String contactphoneNumber;

    private String createdtime;
}
