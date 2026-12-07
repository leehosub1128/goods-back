package org.kyungmin.goodsboys.commerce.config.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.repository.MemberRoleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final MemberRoleRepository memberRoleRepository;

    @Value("${jwt.cookie-name:ACCESS_TOKEN}")
    private String jwtCookieName;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String bearerToken = request.getHeader("Authorization");
        String token = null;

        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            token = bearerToken.substring(7);
        } else {
            token = resolveTokenFromCookie(request);
        }

        if (StringUtils.hasText(token) && jwtTokenProvider.validateToken(token)) {
            var tokenAuthentication = jwtTokenProvider.getAuthentication(token);
            var principal = (JwtUserPrincipal) tokenAuthentication.getPrincipal();
            // Token roles are snapshots: revoked roles and inactive accounts must take effect now.
            var currentRoles = memberRoleRepository.findRolesForToken(principal.getMemberId(),
                    MemberStatus.ACTIVE, jwtTokenProvider.getTokenVersion(token));
            SecurityContextHolder.clearContext();
            if (!currentRoles.isEmpty()) {
                var authorities = currentRoles.stream()
                        .map(role -> new SimpleGrantedAuthority("ROLE_" + role.name()))
                        .toList();
                SecurityContextHolder.getContext().setAuthentication(
                        new UsernamePasswordAuthenticationToken(principal, null, authorities));
            }
        }

        filterChain.doFilter(request, response);
    }

    private String resolveTokenFromCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null || cookies.length == 0) {
            return null;
        }

        for (Cookie cookie : cookies) {
            if (jwtCookieName.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }

        return null;
    }
}
