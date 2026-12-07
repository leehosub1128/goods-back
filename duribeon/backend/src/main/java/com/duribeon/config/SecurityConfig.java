package com.duribeon.config;

import com.duribeon.repository.MemberRepository;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class SecurityConfig {
  private final SecretKey key;

  SecurityConfig(@Value("${JWT_SECRET}") String secret) {
    key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  public String access(UUID id) {
    Instant now = Instant.now();
    return Jwts.builder()
        .issuer("duribeon")
        .subject(id.toString())
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plusSeconds(900)))
        .signWith(key)
        .compact();
  }

  @Bean
  BCryptPasswordEncoder passwords() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http, MemberRepository members) throws Exception {
    var bearer =
        new OncePerRequestFilter() {
          protected void doFilterInternal(
              HttpServletRequest req, HttpServletResponse res, FilterChain chain)
              throws IOException, ServletException {
            String header = req.getHeader("Authorization");
            if (header != null && header.startsWith("Bearer ")) {
              try {
                String sub =
                    Jwts.parser()
                        .verifyWith(key)
                        .requireIssuer("duribeon")
                        .build()
                        .parseSignedClaims(header.substring(7))
                        .getPayload()
                        .getSubject();
                members
                    .findById(UUID.fromString(sub))
                    .ifPresent(
                        m ->
                            SecurityContextHolder.getContext()
                                .setAuthentication(
                                    new UsernamePasswordAuthenticationToken(
                                        sub,
                                        null,
                                        List.of(
                                            new SimpleGrantedAuthority(
                                                m.isAdmin() ? "ROLE_ADMIN" : "ROLE_USER")))));
              } catch (JwtException | IllegalArgumentException ignored) {
              }
            }
            chain.doFilter(req, res);
          }
        };
    return http.cors(org.springframework.security.config.Customizer.withDefaults())
        .csrf(c -> c.disable())
        .sessionManagement(c -> c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            c ->
                c.requestMatchers("/health", "/api/info", "/actuator/health", "/auth/**", "/error")
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "/invite/*")
                    .permitAll()
                    .requestMatchers(
                        "/swagger-ui/index.html", "/openapi.json", "/webjars/swagger-ui/**")
                    .permitAll()
                    .requestMatchers("/admin/**")
                    .hasRole("ADMIN")
                    .anyRequest()
                    .authenticated())
        .exceptionHandling(c -> c.authenticationEntryPoint((q, r, e) -> r.sendError(401)))
        .addFilterBefore(bearer, UsernamePasswordAuthenticationFilter.class)
        .build();
  }
}
