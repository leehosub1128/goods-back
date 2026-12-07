package rema.albaapp.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenUtility jwtTokenUtility;
    private final AuthenticationManager authenticationManager;

    // ✅ JWT 인증을 건너뛸 경로들 (소문자 비교)
    private static final List<String> EXCLUDED_PATHS = List.of(
            "/member/signup",
            "/member/login",
            "/member/findid",
            "/member/resetpassword",
            "/member/logout",
            "/swagger",
            "/v3",
            "/error"
    );


    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        // 요청 경로를 소문자 + 공백 제거로 변환
        String path = request.getRequestURI().toLowerCase().trim();

        // ✅ JWT 인증을 제외할 경로이면 바로 통과
        if (isExcludedPath(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        // ✅ Authorization 헤더에서 토큰 추출
        String header = jwtTokenUtility.resolveToken(request);
        if (header != null) {
            String token = jwtTokenUtility.getTokenAtHeader(header);
            if (jwtTokenUtility.validateToken(token)) {
                Authentication auth = jwtTokenUtility.getAuthentication(token);
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        }

        filterChain.doFilter(request, response);
    }

    // ✅ 요청 경로가 예외 리스트에 포함되는지 검사
    private boolean isExcludedPath(String path) {
        for (String excluded : EXCLUDED_PATHS) {
            if (path.equals(excluded) || path.startsWith(excluded + "/")) {
                return true;
            }
        }
        return false;
    }




}
