package com.example.storeflow_back.controller;

import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import com.example.storeflow_back.dto.MemberDto.MemberResponse;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.service.MemberService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.http.MediaType.APPLICATION_JSON;

@ExtendWith(MockitoExtension.class)
class MemberControllerTests {

    @Mock
    private MemberService memberService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new MemberController(memberService))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void authenticatedMemberIdIsPassedToTheService() throws Exception {
        var principal = new JwtUserPrincipal(42L);
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of());
        SecurityContextHolder.getContext().setAuthentication(authentication);
        when(memberService.getMyInfo(42L)).thenReturn(new MemberResponse(
                42L,
                "storeflow",
                "user@example.com",
                "사용자",
                MemberRole.STAFF,
                false,
                false,
                LocalDateTime.of(2026, 7, 31, 12, 0)
        ));

        mockMvc.perform(get("/member/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.memberId").value(42L));
    }

    @Test
    void signupJsonIsDeserializedAndValidated() throws Exception {
        mockMvc.perform(post("/member/signup")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "loginId": "storeflow",
                                  "email": "user@example.com",
                                  "password": "short",
                                  "name": "사용자"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @EnumSource(MemberRole.class)
    void ownerAndStaffCanSignUp(MemberRole role) throws Exception {
        when(memberService.signUp(any())).thenReturn(new MemberResponse(
                1L,
                "storeflow",
                "user@example.com",
                "사용자",
                role,
                false,
                false,
                LocalDateTime.of(2026, 7, 31, 12, 0)
        ));

        mockMvc.perform(post("/member/signup")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "loginId": "storeflow",
                                  "email": "user@example.com",
                                  "password": "password",
                                  "name": "사용자",
                                  "role": "%s",
                                  "emailVerificationId": "c10cc253-cf9d-44c5-a44b-89aac393d64f"
                                }
                                """.formatted(role)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role").value(role.name()));
    }
}
