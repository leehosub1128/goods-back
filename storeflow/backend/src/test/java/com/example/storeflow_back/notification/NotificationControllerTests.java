package com.example.storeflow_back.notification;

import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class NotificationControllerTests {

    private NotificationService service;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(NotificationService.class);
        mvc = MockMvcBuilders.standaloneSetup(new NotificationController(service))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(new JwtUserPrincipal(7L), null, List.of())
        );
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void listAndUnreadCountUseAuthenticatedMemberOnly() throws Exception {
        var notification = new NotificationResponse(
                3L, "ISSUE_ASSIGNED", "담당 지정", "이슈가 배정되었습니다.", false,
                Instant.parse("2026-07-31T06:00:00Z"), null, 20L, 30L
        );
        when(service.list(7L)).thenReturn(List.of(notification));
        when(service.unreadCount(7L)).thenReturn(1L);

        mvc.perform(get("/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].notificationId").value(3L))
                .andExpect(jsonPath("$.data[0].read").value(false));
        mvc.perform(get("/notifications/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").value(1L));

        verify(service).list(7L);
        verify(service).unreadCount(7L);
    }

    @Test
    void markingReadIsIdempotentAndScopedToAuthenticatedMember() throws Exception {
        var read = new NotificationResponse(
                3L, "ISSUE_ASSIGNED", "담당 지정", "이슈가 배정되었습니다.", true,
                Instant.parse("2026-07-31T06:00:00Z"), Instant.parse("2026-07-31T06:01:00Z"), 20L, 30L
        );
        when(service.markRead(7L, 3L)).thenReturn(read);

        mvc.perform(patch("/notifications/3/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.read").value(true));
        mvc.perform(patch("/notifications/3/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.read").value(true));

        verify(service, org.mockito.Mockito.times(2)).markRead(7L, 3L);
    }

    @Test
    void markingAllReadUsesAuthenticatedMember() throws Exception {
        mvc.perform(patch("/notifications/read-all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        verify(service).markAllRead(7L);
    }
}
