package org.kyungmin.goodsboys.commerce.config.jwt;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class JwtUserPrincipal {
    private Long memberId;
    private String providerId;
    private String email;
    private String providerType;

    public static Long requireMemberId(JwtUserPrincipal principal) {
        if (principal == null) {
            throw new org.kyungmin.goodsboys.common.exception.CustomException(
                    org.kyungmin.goodsboys.common.exception.ErrorCode.UNAUTHENTICATED);
        }
        return principal.getMemberId();
    }
}
