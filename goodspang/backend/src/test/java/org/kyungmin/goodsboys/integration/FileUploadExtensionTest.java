package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression test for a bug found 2026-08-27: the stored file's extension was taken from the
 * client-supplied original filename, not the validated Content-Type. An attacker could upload a
 * file named e.g. "shell.html" with a spoofed "image/png" Content-Type header -- it would pass
 * validation and get saved (and served back same-origin) with the ".html" extension intact,
 * a stored-XSS vector. Fixed by deriving the extension only from the validated Content-Type.
 */
class FileUploadExtensionTest extends AbstractIntegrationTest {

    private final List<Long> createdMemberIds = new ArrayList<>();

    @Test
    void maliciousFilenameExtensionIsIgnoredInFavorOfTheValidatedContentType() throws Exception {
        AbstractIntegrationTest.TestAccount account = signUpAndLogin();
        createdMemberIds.add(account.memberId());

        var maliciousFile = new org.springframework.mock.web.MockMultipartFile(
                "file",
                "shell.html",
                "image/png",
                java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=")
        );

        var result = mockMvc.perform(multipart("/member/" + account.memberId() + "/profile-image/upload")
                        .file(maliciousFile)
                        .cookie(account.authCookie()))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        String imageUrl = json.get("data").get("profileImageUrl").asText();

        assertTrue(imageUrl.endsWith(".png"), "expected a safe image extension, got: " + imageUrl);
        assertFalse(imageUrl.contains(".html"), "the attacker-chosen extension must never survive, got: " + imageUrl);
    }

    @AfterEach
    void cleanup() {
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
