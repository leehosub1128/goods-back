package org.kyungmin.goodsboys.commerce.config.ratelimit;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

    private Rule defaults = new Rule();
    private List<ScopedRule> rules = new ArrayList<>();
    private List<String> excludePrefixes = new ArrayList<>();

    /**
     * X-Forwarded-For/X-Real-IP are client-supplied and trivially spoofable unless a reverse proxy
     * in front of this app is known to overwrite (not append to) them before they reach us. Default
     * false so every rate-limit rule keys on the actual TCP peer address until that's confirmed for
     * the real deployment; flip on via APP_RATE_LIMIT_TRUST_FORWARDED_HEADERS once verified.
     */
    private boolean trustForwardedHeaders = false;

    @Getter
    @Setter
    public static class Rule {
        private int maxRequests = 120;
        private long windowSeconds = 60;
    }

    @Getter
    @Setter
    public static class ScopedRule {
        private String pattern;
        private int maxRequests;
        private long windowSeconds;
    }
}
