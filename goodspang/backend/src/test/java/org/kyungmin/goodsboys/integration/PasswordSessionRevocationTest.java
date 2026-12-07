package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PasswordSessionRevocationTest extends AbstractIntegrationTest {
    @Test void passwordChangeRevokesOldCookiesAndNewLoginWorks() throws Exception {
        var user = signUpAndLogin();
        try {
            mockMvc.perform(put("/member/" + user.memberId() + "/password").cookie(user.authCookie())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"currentPassword\":\"testpass123\",\"newPassword\":\"updatedpass456\"}"))
                    .andExpect(status().isOk());
            mockMvc.perform(get("/orders").cookie(user.authCookie())).andExpect(status().isUnauthorized());
            var result = mockMvc.perform(post("/member/login").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"providerId\":\"" + user.providerId() + "\",\"password\":\"updatedpass456\"}"))
                    .andExpect(status().isOk()).andReturn();
            var cookie = result.getResponse().getCookie("ACCESS_TOKEN");
            org.junit.jupiter.api.Assertions.assertNotNull(cookie);
            mockMvc.perform(get("/orders").cookie(cookie)).andExpect(status().isOk());
        } finally { deleteAccount(user.memberId()); }
    }
}
