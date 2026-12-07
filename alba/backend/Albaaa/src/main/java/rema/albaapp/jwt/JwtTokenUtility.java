package rema.albaapp.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import rema.albaapp.entity.Member;
import rema.albaapp.repository.MemberRepository;

import java.security.Key;
import java.util.Date;
import java.util.List;
import java.util.stream.Collectors;

@Component
public class JwtTokenUtility {

    private final MemberRepository memberRepository;

    private final Key key;
    private final long tokenValidMillisecond;

    public JwtTokenUtility(
            @Value("${jwt.secret}") String secretKey,
            @Value("${jwt.expiration-time}") long tokenValidMillisecond,
            MemberRepository memberRepository
    ) {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        this.key = Keys.hmacShaKeyFor(keyBytes);
        this.tokenValidMillisecond = tokenValidMillisecond;
        this.memberRepository = memberRepository;
    }

    private Claims parseClaims(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    public String createToken(String userId, List<String> role) {
        Claims claims = Jwts.claims().setSubject(userId);
        claims.put("role", role);

        Date now = new Date();

        return Jwts.builder()
                .setClaims(claims)
                .setIssuedAt(now)
                .setExpiration(new Date(now.getTime() + tokenValidMillisecond))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    public Authentication getAuthentication(String token) {
        Claims claims = parseClaims(token);

        // JWT에서 userId 추출
        String userId = claims.getSubject();

        // DB에서 Member 조회 (principal 로 사용)
        Member member = memberRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

        // JWT 속 roles 불러오기
        @SuppressWarnings("unchecked")
        List<String> roles = (List<String>) claims.get("role");

        // Spring Security 권한 형태로 변환
        List<GrantedAuthority> authorities = roles.stream()
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role)) // 핵심
                .collect(Collectors.toList());

        // Authentication 생성 (principal = Member 객체)
        return new UsernamePasswordAuthenticationToken(member, null, authorities);
    }

    public String resolveToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null) {
            header = request.getHeader("authorization"); // React Native 대응
        }
        return header;
    }


    public boolean validateToken(String token) {
        try {
            // parseClaims() 를 그대로 사용하여 검증 일치시킴
            parseClaims(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }



    public String getTokenAtHeader(String header) {
        if (header == null || header.isBlank()) return null;

        String[] parts = header.split(" ");
        return parts.length > 1 ? parts[1] : parts[0];
    }
}

