package com.example.storeflow_back.config.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class JwtTokenProviderTests {

    private static final String SECRET = "storeflow-test-secret-key-must-be-at-least-thirty-two-bytes";

    private JwtTokenProvider jwtTokenProvider;

    @BeforeEach
    void setUp() {
        jwtTokenProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(jwtTokenProvider, "secretKey", SECRET);
        ReflectionTestUtils.setField(jwtTokenProvider, "accessTokenExpirationMs", 60_000L);
        jwtTokenProvider.init();
    }

    @Test
    void tokenContainsOnlyTheMemberIdentityNeededByControllers() {
        String token = jwtTokenProvider.createAccessToken(42L);

        Claims claims = Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)))
                .build()
                .parseSignedClaims(token)
                .getPayload();
        Authentication authentication = jwtTokenProvider.getAuthentication(token);

        assertThat(claims.getSubject()).isEqualTo("42");
        assertThat(claims).doesNotContainKeys("loginId", "email");
        assertThat(((JwtUserPrincipal) authentication.getPrincipal()).memberId()).isEqualTo(42L);
        assertThat(authentication.getAuthorities()).isEmpty();
    }

    @Test
    void invalidTokenDoesNotAuthenticate() {
        assertThat(jwtTokenProvider.getAuthentication("invalid-token")).isNull();
    }
}
