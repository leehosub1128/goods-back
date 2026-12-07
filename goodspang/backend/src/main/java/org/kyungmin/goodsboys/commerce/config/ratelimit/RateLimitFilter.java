package org.kyungmin.goodsboys.commerce.config.ratelimit;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private final RateLimitProperties properties;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();
    private static final int MAX_COUNTERS = 10_000;

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 60_000)
    public void evictExpired() {
        long now = System.currentTimeMillis();
        counters.entrySet().removeIf(entry -> entry.getValue().expiresAt < now);
    }

    public RateLimitFilter(RateLimitProperties properties) {
        this.properties = properties;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        for (String excluded : properties.getExcludePrefixes()) {
            if (path.startsWith(excluded)) {
                return true;
            }
        }

        return false;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();
        String clientIp = resolveClientIp(request);
        RateRule rule = resolveRule(path);
        String key = clientIp + "|" + method + "|" + rule.bucket();

        WindowCounter counter;
        synchronized (counters) {
            counter = counters.get(key);
            if (counter == null) {
                if (counters.size() >= MAX_COUNTERS) evictExpired();
                if (counters.size() >= MAX_COUNTERS) {
                    response.setStatus(429);
                    response.setHeader("Retry-After", "60");
                    return;
                }
                counter = new WindowCounter();
                counters.put(key, counter);
            }
        }
        long now = System.currentTimeMillis();
        long retryAfterSeconds = counter.tryAcquire(rule, now);

        if (retryAfterSeconds > 0) {
            log.warn(
                    "Rate limit exceeded: ip={}, method={}, path={}, limit={} per {}s, retryAfter={}s",
                    clientIp,
                    method,
                    path,
                    rule.maxRequests(),
                    rule.window().toSeconds(),
                    retryAfterSeconds
            );
            response.setStatus(429);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));

            ApiResponse<Void> body = ApiResponse.fail("요청이 너무 많습니다. 잠시 후 다시 시도해주세요.");
            response.getWriter().write(OBJECT_MAPPER.writeValueAsString(body));
            return;
        }

        filterChain.doFilter(request, response);
    }

    private RateRule resolveRule(String path) {
        for (RateLimitProperties.ScopedRule scopedRule : properties.getRules()) {
            if (matchesPattern(scopedRule.getPattern(), path)) {
                return new RateRule(
                        scopedRule.getPattern(),
                        scopedRule.getMaxRequests(),
                        Duration.ofSeconds(scopedRule.getWindowSeconds())
                );
            }
        }
        RateLimitProperties.Rule defaults = properties.getDefaults();
        return new RateRule(
                "default",
                defaults.getMaxRequests(),
                Duration.ofSeconds(defaults.getWindowSeconds())
        );
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (properties.isTrustForwardedHeaders()) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                return forwarded.split(",")[0].trim();
            }
            String realIp = request.getHeader("X-Real-IP");
            if (realIp != null && !realIp.isBlank()) {
                return realIp.trim();
            }
        }
        return request.getRemoteAddr();
    }

    private record RateRule(String bucket, int maxRequests, Duration window) {
    }

    private static boolean matchesPattern(String pattern, String path) {
        return pattern != null && !pattern.isBlank() && new org.springframework.util.AntPathMatcher().match(pattern, path);
    }

    private static class WindowCounter {
        private final ArrayDeque<Long> hits = new ArrayDeque<>();
        private volatile long expiresAt = Long.MAX_VALUE;

        synchronized long tryAcquire(RateRule rule, long nowMillis) {
            long windowMillis = rule.window().toMillis();
            expiresAt = nowMillis + windowMillis;
            long oldestAllowed = nowMillis - windowMillis;

            while (!hits.isEmpty() && hits.peekFirst() <= oldestAllowed) {
                hits.pollFirst();
            }

            if (hits.size() >= rule.maxRequests()) {
                long oldest = hits.peekFirst();
                long waitMillis = (oldest + windowMillis) - nowMillis;
                return Math.max(1, (long) Math.ceil(waitMillis / 1000.0));
            }

            hits.addLast(nowMillis);
            return 0;
        }
    }
}
