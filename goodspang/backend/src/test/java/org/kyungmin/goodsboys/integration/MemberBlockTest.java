package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

class MemberBlockTest extends AbstractIntegrationTest {
    @Autowired MemberBlockRepository blocks;
    @Autowired DesignerFollowRepository follows;

    @Test void blockingRemovesBothFollowsAndCannotBeBypassedOrRemovedByTarget() throws Exception {
        var a=signUpAndLogin(); var b=signUpAndLogin();
        try {
            follow(a,b).andExpect(status().isOk()); follow(b,a).andExpect(status().isOk());
            mockMvc.perform(put("/interactions/blocks/"+b.memberId())).andExpect(status().isUnauthorized());
            mockMvc.perform(put("/interactions/blocks/"+a.memberId()).cookie(a.authCookie())).andExpect(status().isBadRequest());
            for (int i=0;i<2;i++) mockMvc.perform(put("/interactions/blocks/"+b.memberId()).cookie(a.authCookie())).andExpect(status().isOk());
            assertThat(follows.findByFollowerMemberMemberId(a.memberId())).isEmpty();
            assertThat(follows.findByFollowerMemberMemberId(b.memberId())).isEmpty();
            follow(a,b).andExpect(status().isBadRequest()); follow(b,a).andExpect(status().isBadRequest());
            mockMvc.perform(get("/interactions/blocks/mine").cookie(a.authCookie())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalElements").value(1)).andExpect(jsonPath("$.data.content[0].memberId").value(b.memberId()));
            mockMvc.perform(get("/interactions/blocks/mine").cookie(b.authCookie())).andExpect(jsonPath("$.data.content").isEmpty());
            mockMvc.perform(delete("/interactions/blocks/"+a.memberId()).cookie(b.authCookie())).andExpect(status().isOk());
            follow(b,a).andExpect(status().isBadRequest());
            mockMvc.perform(delete("/interactions/blocks/"+b.memberId()).cookie(a.authCookie())).andExpect(status().isOk());
            assertThat(follows.findByFollowerMemberMemberId(a.memberId())).isEmpty();
            follow(b,a).andExpect(status().isOk());
        } finally {
            runInCommerceTransaction(() -> {
                blocks.deleteByBlockerIdAndBlockedId(a.memberId(),b.memberId());
                blocks.deleteByBlockerIdAndBlockedId(b.memberId(),a.memberId());
                follows.deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(a.memberId(),b.memberId());
                follows.deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(b.memberId(),a.memberId());
            });
            deleteAccount(a.memberId()); deleteAccount(b.memberId());
        }
    }

    private org.springframework.test.web.servlet.ResultActions follow(TestAccount a, TestAccount b) throws Exception {
        return mockMvc.perform(post("/interactions/follows/toggle").cookie(a.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("followingMemberId",b.memberId()))));
    }
    @Test void concurrentFollowCannotSurviveBlock() throws Exception {
        var a=signUpAndLogin(); var b=signUpAndLogin();
        try {
            var followTask=java.util.concurrent.CompletableFuture.runAsync(() -> {
                try {
                    int code=follow(b,a).andReturn().getResponse().getStatus();
                    assertThat(code).isIn(200,400);
                } catch(Exception e) { throw new RuntimeException(e); }
            });
            var blockTask=java.util.concurrent.CompletableFuture.runAsync(() -> {
                try { mockMvc.perform(put("/interactions/blocks/"+b.memberId()).cookie(a.authCookie())).andExpect(status().isOk()); }
                catch(Exception e) { throw new RuntimeException(e); }
            });
            java.util.concurrent.CompletableFuture.allOf(followTask,blockTask).get(20,java.util.concurrent.TimeUnit.SECONDS);
            assertThat(blocks.existsByBlockerIdAndBlockedId(a.memberId(),b.memberId())).isTrue();
            assertThat(follows.findByFollowerMemberMemberId(b.memberId())).isEmpty();
        } finally {
            runInCommerceTransaction(() -> {
                blocks.deleteByBlockerIdAndBlockedId(a.memberId(),b.memberId());
                follows.deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(b.memberId(),a.memberId());
            });
            deleteAccount(a.memberId()); deleteAccount(b.memberId());
        }
    }
}
