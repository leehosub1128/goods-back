package rema.albaapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import rema.albaapp.entity.role.Role;

@Getter
@AllArgsConstructor
@NoArgsConstructor
public class MemberResponse {
    private Long id;
    private String userId;
    private String name;
    private String email;
    private String phoneNumber;
    private Role role;

    // 🔥 추가: 자동로그인에서도 매장 정보를 내려주기 위함
    private Long workplaceId;
    private String workplaceName;


}
