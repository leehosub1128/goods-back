package com.example.storeflow_back.dashboard;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.YearMonth;
import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DashboardControllerTests {
    private DashboardService service;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(DashboardService.class);
        mvc = MockMvcBuilders.standaloneSetup(new DashboardController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(new JwtUserPrincipal(7L), null, List.of()));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void authenticatedOwnerReceivesEnvelopeForRequestedMonth() throws Exception {
        // Given
        YearMonth month = YearMonth.of(2026, 8);
        when(service.dashboard(7L, month)).thenReturn(
                new DashboardResponse(month, DashboardResponse.Totals.ZERO, List.of()));

        // When / Then
        mvc.perform(get("/dashboard?month=2026-08"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.month").value("2026-08"))
                .andExpect(jsonPath("$.data.stores").isEmpty());
        verify(service).dashboard(7L, month);
    }

    @Test
    void staffIsForbiddenAndMalformedMonthIsBadRequest() throws Exception {
        // Given
        when(service.dashboard(7L, YearMonth.of(2026, 8)))
                .thenThrow(new AccessDeniedException("OWNER only"));

        // When / Then
        mvc.perform(get("/dashboard?month=2026-08"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/dashboard?month=August"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        mvc.perform(get("/dashboard"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }
}
