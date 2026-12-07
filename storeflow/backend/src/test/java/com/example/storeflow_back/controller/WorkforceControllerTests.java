package com.example.storeflow_back.controller;

import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import com.example.storeflow_back.dto.WorkforceDto.StaffRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceRequestResponse;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.entity.WorkforceRequestType;
import com.example.storeflow_back.service.WorkforceService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class WorkforceControllerTests {

    @Mock
    private WorkforceService workforceService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new WorkforceController(workforceService))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        var principal = new JwtUserPrincipal(11L);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of())
        );
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void staffRequestJsonReachesAuthenticatedPublicApi() throws Exception {
        LocalDate requestedDate = LocalDate.of(2026, 8, 3);
        when(workforceService.createRequest(
                org.mockito.ArgumentMatchers.eq(11L),
                org.mockito.ArgumentMatchers.eq(7L),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(new WorkforceRequestResponse(
                4L,
                7L,
                11L,
                WorkforceRequestType.TIME_OFF,
                requestedDate,
                "appointment",
                WorkforceRequestStatus.PENDING,
                null,
                null,
                null
        ));

        mockMvc.perform(post("/stores/7/workforce/requests")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "TIME_OFF",
                                  "requestedDate": "2026-08-03",
                                  "details": "appointment"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.memberId").value(11L))
                .andExpect(jsonPath("$.data.status").value("PENDING"));

        ArgumentCaptor<StaffRequestCommand> command = ArgumentCaptor.forClass(StaffRequestCommand.class);
        verify(workforceService).createRequest(
                org.mockito.ArgumentMatchers.eq(11L),
                org.mockito.ArgumentMatchers.eq(7L),
                command.capture()
        );
        assertEquals(WorkforceRequestType.TIME_OFF, command.getValue().type());
    }
}
