package rema.albaapp.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class SchedulesDto {

    @NotBlank(message = "일정 제목 입력 안함")
    private String title;

    @NotBlank(message = "일정 입력 안함")
    private String dayOfWeek;

    @NotBlank(message = "출근시간 입력 안함")
    private String startTime;

    @NotBlank(message = "퇴근시간 입력 안함")
    private String endTime;

}
