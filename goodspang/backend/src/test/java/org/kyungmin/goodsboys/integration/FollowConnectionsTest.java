package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.kyungmin.goodsboys.commerce.repository.DesignerFollowRepository;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FollowConnectionsTest extends AbstractIntegrationTest {
    @Autowired DesignerFollowRepository follows;

    @Test void followsArePrivatePaginatedAndRemovable() throws Exception {
        var viewer = signUpAndLogin();
        var creator = signUpAndLogin();
        try {
            mockMvc.perform(get("/interactions/follows/connections")).andExpect(status().isUnauthorized());
            mockMvc.perform(post("/interactions/follows/toggle").cookie(viewer.authCookie())
                    .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("followingMemberId", viewer.memberId()))))
                    .andExpect(status().isBadRequest());
            var followBody = objectMapper.writeValueAsString(Map.of("followingMemberId", creator.memberId()));
            mockMvc.perform(post("/interactions/follows/toggle").cookie(viewer.authCookie()).contentType(MediaType.APPLICATION_JSON).content(followBody))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(true));
            mockMvc.perform(get("/interactions/follows/connections?type=following&size=1&memberId=" + creator.memberId()).cookie(viewer.authCookie()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.followingCount").value(1))
                    .andExpect(jsonPath("$.data.followerCount").value(0)).andExpect(jsonPath("$.data.totalPages").value(1))
                    .andExpect(jsonPath("$.data.members[0].memberId").value(creator.memberId()))
                    .andExpect(jsonPath("$.data.members[0].email").doesNotExist());
            mockMvc.perform(get("/interactions/follows/connections?type=followers").cookie(creator.authCookie()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.members[0].memberId").value(viewer.memberId()));
            mockMvc.perform(get("/interactions/follows/connections?type=bad").cookie(viewer.authCookie())).andExpect(status().isBadRequest());
            mockMvc.perform(get("/interactions/follows/connections?size=101").cookie(viewer.authCookie())).andExpect(status().isBadRequest());
            mockMvc.perform(post("/interactions/follows/toggle").cookie(viewer.authCookie()).contentType(MediaType.APPLICATION_JSON).content(followBody))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(false));
            mockMvc.perform(get("/interactions/follows/connections").cookie(viewer.authCookie()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.members").isEmpty()).andExpect(jsonPath("$.data.followingCount").value(0));
        } finally {
            follows.findByFollowerMemberMemberId(viewer.memberId()).forEach(follows::delete);
            deleteAccount(viewer.memberId()); deleteAccount(creator.memberId());
        }
    }
}
