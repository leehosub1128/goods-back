package org.kyungmin.goodsboys.content.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class GpuRenderJobServiceTest {
    private static final String TOKEN = "a".repeat(64);
    private static final String ARTWORK = "12345678-1234-1234-1234-123456789abc.png";

    @TempDir Path uploadDir;

    @Test
    void ownerCanQueueAndWorkerCanCompletePersistedRender() throws Exception {
        var documents = mock(AiDesignDocumentRepository.class);
        var versions = mock(AiDesignVersionRepository.class);
        var images = mock(DesignImageStorageService.class);
        var document = AiDesignDocument.builder().aiDesignId("design-1").memberId(9L).productId(7L).build();
        var version = AiDesignVersion.builder().aiDesignDocument(document).versionNo(1)
                .designJson("{\"mode\":\"human-preview\",\"modelType\":\"male\",\"shirtColor\":\"#f8fafc\"}")
                .previewImageUrl("/api/uploads/design/" + ARTWORK).build();
        when(documents.findById("design-1")).thenReturn(Optional.of(document));
        when(versions.findTopByAiDesignDocumentAiDesignIdOrderByVersionNoDesc("design-1"))
                .thenReturn(Optional.of(version));
        when(images.store(any(), isNull())).thenReturn("/uploads/design/render.png");
        Files.createDirectories(uploadDir.resolve("uploads/design"));
        Files.write(uploadDir.resolve("uploads/design").resolve(ARTWORK), new byte[]{(byte) 137, 80, 78, 71});
        var service = service(documents, versions, images);

        var queued = service.submit("design-1", 9L, "quarter");
        assertEquals("QUEUED", queued.status());
        assertThrows(CustomException.class, () -> service.get(queued.id(), 10L));
        assertThrows(ResponseStatusException.class, () -> service.claim("Bearer wrong"));

        var restarted = service(documents, versions, images);
        var claimed = restarted.claim("Bearer " + TOKEN);
        assertEquals(queued.id(), claimed.id());
        assertEquals("male", claimed.model());
        assertEquals(uploadDir.resolve("uploads/design").resolve(ARTWORK),
                restarted.artwork("Bearer " + TOKEN, claimed.id(), claimed.claimId()));
        var png = new MockMultipartFile("file", "render.png", "image/png", new byte[]{(byte) 137, 80, 78, 71});
        var done = restarted.complete("Bearer " + TOKEN, claimed.id(), claimed.claimId(), png);
        assertEquals("DONE", done.status());
        assertEquals("/uploads/design/render.png", restarted.get(queued.id(), 9L).resultUrl());
        assertThrows(ResponseStatusException.class,
                () -> restarted.complete("Bearer " + TOKEN, claimed.id(), claimed.claimId(), png));
    }

    @Test
    void rejectedJobDoesNotTrustSubmittedDesignOrExternalImage() throws Exception {
        var documents = mock(AiDesignDocumentRepository.class);
        var versions = mock(AiDesignVersionRepository.class);
        var images = mock(DesignImageStorageService.class);
        var document = AiDesignDocument.builder().aiDesignId("design-1").memberId(9L).productId(7L).build();
        when(documents.findById("design-1")).thenReturn(Optional.of(document));
        var service = service(documents, versions, images);
        assertThrows(CustomException.class, () -> service.submit("design-1", 10L, "front"));
        verifyNoInteractions(versions);

        var version = AiDesignVersion.builder().aiDesignDocument(document).versionNo(1)
                .designJson("{\"mode\":\"human-preview\",\"modelType\":\"female\",\"shirtColor\":\"#18202c\"}")
                .previewImageUrl("https://evil.example/uploads/design/" + ARTWORK).build();
        when(versions.findTopByAiDesignDocumentAiDesignIdOrderByVersionNoDesc("design-1"))
                .thenReturn(Optional.of(version));
        assertThrows(IllegalArgumentException.class, () -> service.submit("design-1", 9L, "front"));
    }

    private GpuRenderJobService service(AiDesignDocumentRepository documents,
                                        AiDesignVersionRepository versions, DesignImageStorageService images) {
        var uploads = new UploadProperties();
        uploads.setDesignDir(uploadDir.resolve("uploads/design").toString());
        return new GpuRenderJobService(documents, versions, images, uploads,
                TOKEN, uploadDir.resolve("private/gpu-render-jobs").toString(), "https://goodspang.shop");
    }
}
