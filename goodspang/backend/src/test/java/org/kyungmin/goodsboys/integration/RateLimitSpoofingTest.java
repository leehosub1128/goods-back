package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Regression test for a bug found 2026-08-27: RateLimitFilter keyed every rule on the
 * client-supplied X-Forwarded-For/X-Real-IP header, which is trivially spoofable -- sending a
 * different fake IP on every request bypassed every rate limit in the app (login brute-force,
 * signup, AI image generation cost protection). Fixed by only trusting those headers when
 * app.rate-limit.trust-forwarded-headers is explicitly turned on (default false).
 *
 * Uses its own property overrides (tighter than application-test.yml's generous defaults) so this
 * class can actually observe a 429 within a few requests.
 */
@TestPropertySource(properties = {
        "app.rate-limit.rules[0].pattern=/member/login",
        "app.rate-limit.rules[0].max-requests=3",
        "app.rate-limit.rules[0].window-seconds=60",
})
class RateLimitSpoofingTest extends AbstractIntegrationTest {

    private static final String LOGIN_BODY = "{\"providerId\":\"nonexistent_rate_limit_probe\",\"password\":\"whatever\"}";

    @Test
    void spoofedForwardedForHeaderDoesNotBypassTheLimit() throws Exception {
        for (int i = 0; i < 3; i++) {
            int status = attemptLogin("203.0.113." + i).getResponse().getStatus();
            assertTrue(status < 429, "request " + i + " should not be rate limited yet, got " + status);
        }

        assertEquals(429, attemptLogin("203.0.113.99").getResponse().getStatus(),
                "same real client should be rate limited on the 4th attempt regardless of the spoofed header");
    }

    private org.springframework.test.web.servlet.MvcResult attemptLogin(String spoofedIp) throws Exception {
        return mockMvc.perform(post("/member/login")
                        .header("X-Forwarded-For", spoofedIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(LOGIN_BODY))
                .andReturn();
    }
}
