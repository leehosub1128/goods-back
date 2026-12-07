package org.kyungmin.goodsboys.common.file;

import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
public class DesignImageStorageService extends AbstractImageStorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
    private static final int MAX_DESIGN_JSON_LENGTH = 2_000_000;
    private static final Pattern AI_DESIGN_ID_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{1,80}$");
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp",
            "image/gif"
    );

    public DesignImageStorageService(UploadProperties uploadProperties) {
        super(uploadProperties.getDesignDir(), "/uploads/design/", "디자인");
    }

    // Multipart uploads use the base class's validateImage(MultipartFile) directly -- it enforces
    // the same allowlist/size limit as ALLOWED_IMAGE_TYPES/MAX_FILE_SIZE below, which exist here only
    // because storeGeneratedImage validates a raw byte[] (AI-generated image) instead of a MultipartFile.

    public String storeGeneratedImage(byte[] imageBytes, String contentType) {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("저장할 AI 이미지가 없습니다.");
        }
        if (imageBytes.length > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("AI 이미지 크기는 5MB 이하여야 합니다.");
        }

        String normalizedContentType = contentType == null ? "image/jpeg" : contentType.toLowerCase(Locale.ROOT);
        if (!ALLOWED_IMAGE_TYPES.contains(normalizedContentType)) {
            throw new IllegalArgumentException("AI 이미지 형식이 올바르지 않습니다.");
        }

        try {
            Path uploadDir = Paths.get(getUploadDir()).toAbsolutePath().normalize();
            Path generatedDir = uploadDir.resolve("ai-generated").normalize();
            Files.createDirectories(generatedDir);

            if (!generatedDir.startsWith(uploadDir)) {
                throw new IllegalArgumentException("Invalid generated image directory path.");
            }

            String extension = extractExtension(null, normalizedContentType);
            String savedFileName = UUID.randomUUID() + extension;
            Path targetPath = generatedDir.resolve(savedFileName).normalize();

            if (!targetPath.startsWith(generatedDir)) {
                throw new IllegalArgumentException("Invalid generated image path.");
            }

            Files.write(targetPath, imageBytes);

            return getUrlPrefix() + "ai-generated/" + savedFileName;
        } catch (IOException e) {
            log.error("AI generated image save failed", e);
            throw new IllegalStateException("AI 생성 이미지 저장 중 오류가 발생했습니다.");
        }
    }

    public StoredCompletedDesign storeCompletedDesign(String aiDesignId, MultipartFile file, String designJson) {
        if (aiDesignId == null || aiDesignId.isBlank() || !AI_DESIGN_ID_PATTERN.matcher(aiDesignId).matches()) {
            throw new IllegalArgumentException("Invalid aiDesignId.");
        }

        validateImage(file);
        if (designJson != null && designJson.length() > MAX_DESIGN_JSON_LENGTH) {
            throw new IllegalArgumentException("designJson is too large.");
        }

        try {
            Path uploadDir = Paths.get(getUploadDir()).toAbsolutePath().normalize();
            String exportId = UUID.randomUUID().toString();
            Path designDir = uploadDir.resolve("completed").resolve(aiDesignId).resolve(exportId).normalize();
            Files.createDirectories(designDir);

            if (!designDir.startsWith(uploadDir)) {
                throw new IllegalArgumentException("Invalid design directory path.");
            }

            String extension = extractExtension(file.getOriginalFilename(), file.getContentType());
            String imageFileName = "design-preview" + extension;
            Path imagePath = designDir.resolve(imageFileName).normalize();

            if (!imagePath.startsWith(designDir)) {
                throw new IllegalArgumentException("Invalid design image path.");
            }

            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, imagePath, StandardCopyOption.REPLACE_EXISTING);
            }

            String jsonFileName = null;
            if (designJson != null && !designJson.isBlank()) {
                jsonFileName = "design-data.json";
                Path jsonPath = designDir.resolve(jsonFileName).normalize();

                if (!jsonPath.startsWith(designDir)) {
                    throw new IllegalArgumentException("Invalid design metadata path.");
                }

                Files.writeString(
                        jsonPath,
                        designJson,
                        StandardCharsets.UTF_8
                );
            }

            String baseUrl = getUrlPrefix() + "completed/" + aiDesignId + "/" + exportId + "/";
            return new StoredCompletedDesign(
                    baseUrl + imageFileName,
                    jsonFileName != null ? baseUrl + jsonFileName : null
            );
        } catch (IOException e) {
            log.error("Completed design export failed", e);
            throw new IllegalStateException("Failed to save completed design.");
        }
    }

    public void deleteCompletedDesign(String aiDesignId) {
        if (aiDesignId == null || aiDesignId.isBlank()) {
            return;
        }

        try {
            Path uploadDir = Paths.get(getUploadDir()).toAbsolutePath().normalize();
            Path designDir = uploadDir.resolve("completed").resolve(aiDesignId).normalize();

            if (!designDir.startsWith(uploadDir) || Files.notExists(designDir)) {
                return;
            }

            try (var paths = Files.walk(designDir)) {
                paths.sorted(Comparator.reverseOrder())
                        .forEach(path -> {
                            try {
                                Files.deleteIfExists(path);
                            } catch (IOException e) {
                                throw new IllegalStateException("Failed to delete completed design files.", e);
                            }
                        });
            }
        } catch (IOException e) {
            log.warn("Failed to delete completed design folder: {}", aiDesignId, e);
        }
    }

    public record StoredCompletedDesign(String imageUrl, String jsonUrl) {
    }
}
