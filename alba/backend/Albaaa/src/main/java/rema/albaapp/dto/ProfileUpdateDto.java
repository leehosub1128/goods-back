package rema.albaapp.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ProfileUpdateDto {
    private String name;
    private String email;
    private String phoneNumber;
}
