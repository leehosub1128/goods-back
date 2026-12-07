package com.example.storeflow_back.notification;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PushSubscriptionControllerTests {
    private PushSubscriptionService service;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(PushSubscriptionService.class);
        mvc = MockMvcBuilders.standaloneSetup(new PushSubscriptionController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        new JwtUserPrincipal(1L), null, List.of()));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsTheVapidPublicKey() throws Exception {
        when(service.vapidPublicKey()).thenReturn(new VapidPublicKeyResponse("test-key"));

        mvc.perform(get("/push-subscriptions/vapid-public-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.publicKey").value("test-key"));
    }

    @Test
    void registersASubscriptionForTheAuthenticatedMember() throws Exception {
        mvc.perform(post("/push-subscriptions")
                        .contentType("application/json")
                        .content("""
                                {"endpoint":"https://push.example.test/a","p256dhKey":"p256dh","authKey":"auth","userAgent":"agent"}
                                """))
                .andExpect(status().isOk());

        verify(service).register(eq(1L), eq(new PushSubscriptionRequest(
                "https://push.example.test/a", "p256dh", "auth", "agent")));
    }

    @Test
    void rejectsRegistrationMissingRequiredFields() throws Exception {
        mvc.perform(post("/push-subscriptions")
                        .contentType("application/json")
                        .content("""
                                {"endpoint":"","p256dhKey":"p256dh","authKey":"auth"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unregistersASubscriptionByEndpoint() throws Exception {
        mvc.perform(delete("/push-subscriptions").param("endpoint", "https://push.example.test/a"))
                .andExpect(status().isOk());

        verify(service).unregister(1L, "https://push.example.test/a");
    }
}
