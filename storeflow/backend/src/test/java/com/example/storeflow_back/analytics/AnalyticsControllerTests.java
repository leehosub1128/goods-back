package com.example.storeflow_back.analytics;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDate;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AnalyticsControllerTests {
    private AnalyticsService service;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(AnalyticsService.class);
        mvc = MockMvcBuilders.standaloneSetup(new AnalyticsController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(new JwtUserPrincipal(2L), null, List.of()));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void inclusiveDatesAndAuthenticatedStoreReachTheService() throws Exception {
        mvc.perform(get("/stores/10/analytics/issues?from=2026-07-01&to=2026-07-31"))
                .andExpect(status().isOk());

        verify(service).getIssueAnalytics(2L, 10L,
                LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 31));
    }

    @Test
    void reversedTooLongAndForeignRangesReturn4xx() throws Exception {
        when(service.getIssueAnalytics(eq(2L), eq(10L), any(), any()))
                .thenThrow(new IllegalArgumentException("Invalid range."));
        when(service.getIssueAnalytics(eq(2L), eq(99L), any(), any()))
                .thenThrow(new EntityNotFoundException("Store not found."));

        mvc.perform(get("/stores/10/analytics/issues?from=2026-07-02&to=2026-07-01"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/stores/10/analytics/issues?from=2025-07-01&to=2026-07-01"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/stores/99/analytics/issues?from=2026-07-01&to=2026-07-31"))
                .andExpect(status().isNotFound());
    }
}
