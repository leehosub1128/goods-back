package org.kyungmin.goodsboys.commerce.config.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Objects;

@Component
public class JwtTokenProvider {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.access-token-expiration-ms}")
    private long accessTokenExpirationMs;

    private SecretKey key;

    private static final long SOCIAL_SIGNUP_TOKEN_EXPIRATION_MS = 10 * 60 * 1000L;
    private static final String SOCIAL_SIGNUP_PURPOSE = "SOCIAL_SIGNUP";

    @PostConstruct
    protected void init() {
        this.key = Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    public String createAccessToken(Long memberId, String providerId, String email, String providerType, List<String> roles, long tokenVersion) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + accessTokenExpirationMs);

        return Jwts.builder()
                .subject(String.valueOf(memberId))
                .claim("providerId", providerId)
                .claim("email", email)
                .claim("providerType", providerType)
                .claim("tokenVersion", tokenVersion)
                .claim("roles", roles == null || roles.isEmpty() ? List.of("USER") : roles)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(key)
                .compact();
    }

    public boolean validateToken(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            return !SOCIAL_SIGNUP_PURPOSE.equals(claims.get("purpose", String.class));
        } catch (Exception e) {
            return false;
        }
    }

    public long getTokenVersion(String token) {
        Number version = Jwts.parser().verifyWith(key).build().parseSignedClaims(token)
                .getPayload().get("tokenVersion", Number.class);
        return version == null ? -1 : version.longValue();
    }

    public String createSocialSignupToken(Long memberId) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + SOCIAL_SIGNUP_TOKEN_EXPIRATION_MS);

        return Jwts.builder()
                .subject(String.valueOf(memberId))
                .claim("purpose", SOCIAL_SIGNUP_PURPOSE)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(key)
                .compact();
    }

    public Long getSocialSignupMemberId(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }

        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            if (!SOCIAL_SIGNUP_PURPOSE.equals(claims.get("purpose", String.class))) {
                return null;
            }

            return Long.parseLong(claims.getSubject());
        } catch (Exception e) {
            return null;
        }
    }

    public Authentication getAuthentication(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        Long memberId = Long.parseLong(claims.getSubject());

        JwtUserPrincipal principal = new JwtUserPrincipal(
                memberId,
                claims.get("providerId", String.class),
                claims.get("email", String.class),
                claims.get("providerType", String.class)
        );

        List<String> roles = claims.get("roles", List.class);
        List<SimpleGrantedAuthority> authorities = (roles == null ? List.<String>of("USER") : roles).stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(role -> !role.isEmpty())
                .map(role -> role.startsWith("ROLE_") ? role : "ROLE_" + role)
                .distinct()
                .map(SimpleGrantedAuthority::new)
                .toList();

        if (authorities.isEmpty()) {
            authorities = List.of(new SimpleGrantedAuthority("ROLE_USER"));
        }

        return new UsernamePasswordAuthenticationToken(principal, null, authorities);
    }
}
