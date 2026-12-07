package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import java.util.HashMap;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FindIdTest extends AbstractIntegrationTest {
    @Test void findIdRequiresMatchingBirthDate() throws Exception {
        var account = signUpAndLogin();
        try {
            var member = memberRepository.findById(account.memberId()).orElseThrow();
            var body = new HashMap<String, Object>(Map.of("name", member.getName(), "email", member.getEmail()));
            mockMvc.perform(post("/member/find-id").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isBadRequest());
            body.put("birthDate", "1999-01-01");
            mockMvc.perform(post("/member/find-id").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.data.providerId").doesNotExist());
            body.put("birthDate", "2000-01-01");
            mockMvc.perform(post("/member/find-id").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.providerId").value(account.providerId()));
        } finally { deleteAccount(account.memberId()); }
    }
}
