package rema.albaapp.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginResponse {

    private String grantType;      // "Bearer"
    private String accessToken;
    private String refreshToken;

    private Long id;
    private String userId;
    private String name;

    // 프론트에서 쓰는 역할 문자열 ("employee", "owner")
    private String role;

    // ⭐ 매장 정보 (없을 수 있으므로 null 허용)
    private Long workplaceId;
    private String workplaceName;
}
