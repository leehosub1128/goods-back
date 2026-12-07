package rema.albaapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class QrCheckInResponse {
    private String message;
    private LocalDateTime checkInAt;
    private LocalDateTime ScheduledEndAt;
}
