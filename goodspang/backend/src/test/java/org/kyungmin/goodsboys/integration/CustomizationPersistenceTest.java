package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

class CustomizationPersistenceTest extends AbstractIntegrationTest {
    @Test void settingsRoundTripAndDraftCannotBeTakenOver() throws Exception {
        var owner = signUpAndLogin(); var intruder = signUpAndLogin();
        var products = mockMvc.perform(get("/products/page?size=1")).andReturn();
        long product = objectMapper.readTree(products.getResponse().getContentAsString()).get("data").get("items").get(0).get("productId").asLong();
        String id = "print-" + uniqueSuffix();
        String config = "{\"schemaVersion\":1,\"catalogId\":\"short-sleeve\",\"options\":{\"color\":\"black\"},\"layers\":[{\"aiDesignId\":\"" + id + "\",\"versionNo\":3,\"transform\":{\"x\":10,\"y\":-20,\"scale\":1.5,\"rotation\":45}}]}";
        var body = Map.of("aiDesignId", id, "productId", product, "designName", id, "currentVersionNo", 3, "customizationJson", config);
        mockMvc.perform(post("/custom-products/from-design").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());
        var result = mockMvc.perform(get("/custom-products/my").cookie(owner.authCookie())).andExpect(status().isOk()).andReturn();
        String saved = objectMapper.readTree(result.getResponse().getContentAsString()).get("data").get(0).get("customizationJson").asText();
        assertThat(objectMapper.readTree(saved)).isEqualTo(objectMapper.readTree(config));
        mockMvc.perform(post("/custom-products/from-design").cookie(intruder.authCookie()).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/custom-products/from-design").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("aiDesignId", id, "productId", product, "customizationJson", "{\"schemaVersion\":99}"))))
                .andExpect(status().isBadRequest());
    }
}
