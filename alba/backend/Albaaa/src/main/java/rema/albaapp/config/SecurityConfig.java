package rema.albaapp.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import rema.albaapp.jwt.JwtAuthenticationFilter;
import rema.albaapp.jwt.JwtTokenUtility;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtTokenUtility jwtTokenUtility;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, AuthenticationConfiguration authConfig) throws Exception {
        AuthenticationManager authenticationManager = authConfig.getAuthenticationManager();

        http
                // CORS 규칙은 아래 WebMvcConfigurer에서 관리
                .cors(cors -> {})
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 프리플라이트
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // 비인증 허용 REST
                        .requestMatchers(
                                "/member/signup",
                                "/member/login",
                                "/member/findid",
                                "/member/resetpassword",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()

                        // STOMP/SockJS 핸드셰이크 허용
                        .requestMatchers("/ws/chat/**", "/stomp/chat/**").permitAll()

                        // 그 외 API는 인증만 요구 (업무/고용 포함)
                        .requestMatchers("/task/**", "/employment/**").authenticated()
                        .anyRequest().authenticated()
                );

        // JWT 필터 (UsernamePasswordAuthenticationFilter 이전)
        JwtAuthenticationFilter jwtFilter = new JwtAuthenticationFilter(jwtTokenUtility, authenticationManager);
        http.addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public WebMvcConfigurer corsConfigurer() {
        // 개발 편의: 전체 허용 (운영에선 도메인 한정 권장)
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/**")
                        .allowedOriginPatterns("*")
                        .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH")
                        .allowedHeaders("*") // Authorization 포함
                        .allowCredentials(false);
            }
        };
    }
}
