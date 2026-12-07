package com.example.storeflow_back.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class IssueFileServiceTests {
    private static final byte[] PNG = {
            (byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3
    };

    @TempDir
    Path root;

    @Test
    void validPngRoundTripsAndDeletes() throws Exception {
        IssueFileService files = new IssueFileService(root.toString());

        IssueFileService.StoredFile stored = files.save(List.of(png("proof.png"))).getFirst();

        assertArrayEquals(PNG, files.load(stored.storageKey()).getContentAsByteArray());
        files.delete(stored.storageKey());
        assertFalse(Files.exists(root.resolve(stored.storageKey())));
    }

    @Test
    void attachmentCountMustBeBetweenOneAndFive() {
        IssueFileService files = new IssueFileService(root.toString());

        assertThrows(IllegalArgumentException.class, () -> files.save(List.of()));
        assertThrows(IllegalArgumentException.class,
                () -> files.save(Collections.nCopies(6, png("proof.png"))));
    }

    @Test
    void oversizedFileReturnsPayloadTooLargeException() {
        IssueFileService files = new IssueFileService(root.toString());
        byte[] oversized = new byte[(int) IssueFileService.MAX_SIZE + 1];

        assertThrows(MaxUploadSizeExceededException.class,
                () -> files.save(List.of(new MockMultipartFile(
                        "files", "large.png", "image/png", oversized))));
    }

    @Test
    void spoofedMimeAndTraversalNameAreRejectedWithoutFiles() throws Exception {
        IssueFileService files = new IssueFileService(root.toString());

        assertThrows(IllegalArgumentException.class,
                () -> files.save(List.of(png("valid.png"), new MockMultipartFile(
                        "files", "fake.png", "image/png", new byte[]{1, 2, 3}))));
        assertThrows(IllegalArgumentException.class,
                () -> files.save(List.of(new MockMultipartFile(
                        "files", "../escape.png", "image/png", PNG))));
        assertEquals(0, Files.list(root).count());
    }

    private MockMultipartFile png(String name) {
        return new MockMultipartFile("files", name, "image/png", PNG);
    }
}
