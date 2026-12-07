package rema.albaapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import rema.albaapp.entity.role.Role;

@Getter
@AllArgsConstructor
@NoArgsConstructor
public class JwtTokenResponse {
    private String grantType;
    private String accessToken;
    private Long id;
    private String userId;
    private String name;
    private Role role;
}
