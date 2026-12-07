package org.kyungmin.goodsboys.commerce.config.ratelimit;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {
    @Test void changingResourceIdCannotBypassDefaultLimit() throws Exception {
        var props = new RateLimitProperties(); props.getDefaults().setMaxRequests(1);
        var filter = new RateLimitFilter(props);
        var first = new MockHttpServletResponse(); var second = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/products/1"), first, new MockFilterChain());
        filter.doFilter(new MockHttpServletRequest("GET", "/products/2"), second, new MockFilterChain());
        assertThat(first.getStatus()).isEqualTo(200);
        assertThat(second.getStatus()).isEqualTo(429);
        assertThat(second.getHeader("Retry-After")).isNotNull();
    }
}
