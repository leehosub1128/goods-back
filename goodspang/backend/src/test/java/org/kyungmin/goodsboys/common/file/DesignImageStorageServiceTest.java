package org.kyungmin.goodsboys.common.file;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.mock.web.MockMultipartFile;
import java.nio.file.*;
import java.util.Base64;
import static org.assertj.core.api.Assertions.assertThat;

class DesignImageStorageServiceTest {
    @TempDir Path directory;
    @Test void completedUploadsHaveImmutableUrlsAndKeepBothJsonFiles() throws Exception {
        UploadProperties properties = new UploadProperties(); properties.setDesignDir(directory.toString());
        var service = new DesignImageStorageService(properties);
        var file = new MockMultipartFile("file", "image.png", "image/png", Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="));
        var first = service.storeCompletedDesign("doc-1", file, "{\"v\":1}");
        var second = service.storeCompletedDesign("doc-1", file, "{\"v\":2}");
        assertThat(first.imageUrl()).isNotEqualTo(second.imageUrl());
        assertThat(Files.readString(directory.resolve(first.jsonUrl().replace("/uploads/design/", "")))).isEqualTo("{\"v\":1}");
        assertThat(Files.readString(directory.resolve(second.jsonUrl().replace("/uploads/design/", "")))).isEqualTo("{\"v\":2}");
    }
}
