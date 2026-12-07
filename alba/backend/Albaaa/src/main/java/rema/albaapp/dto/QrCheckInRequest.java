package rema.albaapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class QrCheckInRequest {
    private String qr;
    private String userId;
}
