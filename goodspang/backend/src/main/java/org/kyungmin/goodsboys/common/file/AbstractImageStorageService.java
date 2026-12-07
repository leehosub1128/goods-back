package org.kyungmin.goodsboys.common.file;

import lombok.extern.slf4j.Slf4j;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.web.multipart.MultipartFile;

@Slf4j
abstract class AbstractImageStorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;

    // svg/bmp/tiff intentionally excluded: SVG can carry <script>, and neither is worth the risk
    // of an attacker-chosen extension being trusted for a browser-renderable file.
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp",
            "image/gif"
    );

    private final String uploadDir;
    private final String urlPrefix;
    private final String label;

    protected AbstractImageStorageService(String uploadDir, String urlPrefix, String label) {
        this.uploadDir = uploadDir;
        this.urlPrefix = urlPrefix;
        this.label = label;
    }

    public String store(MultipartFile file, String oldImageUrl) {
        validateImage(file);

        try {
            Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
            Files.createDirectories(dir);

            String extension = extractExtension(file.getOriginalFilename(), file.getContentType());
            String savedFileName = UUID.randomUUID() + extension;
            Path targetPath = dir.resolve(savedFileName).normalize();

            if (!targetPath.startsWith(dir)) {
                throw new IllegalArgumentException("잘못된 파일 경로입니다.");
            }

            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }

            deleteIfStoredFile(oldImageUrl);

            return urlPrefix + savedFileName;
        } catch (IOException e) {
            log.error("{} 이미지 저장 실패", label, e);
            throw new IllegalStateException(label + " 이미지 저장 중 오류가 발생했습니다.");
        }
    }

    public void deleteIfStoredFile(String imageUrl) {
        if (imageUrl == null || imageUrl.isBlank() || !imageUrl.startsWith(urlPrefix)) {
            return;
        }

        String fileName = imageUrl.substring(urlPrefix.length());
        if (fileName.isBlank()) {
            return;
        }

        try {
            Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
            Path targetPath = dir.resolve(fileName).normalize();

            if (!targetPath.startsWith(dir)) {
                return;
            }

            Files.deleteIfExists(targetPath);
        } catch (IOException e) {
            log.warn("기존 {} 이미지 삭제 실패: {}", label, imageUrl, e);
        }
    }

    protected void validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 " + label + " 이미지 파일이 없습니다.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("이미지 파일만 업로드할 수 있습니다.");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("이미지 크기는 5MB 이하여야 합니다.");
        }
        try (InputStream input = file.getInputStream()) {
            byte[] header = input.readNBytes(16);
            String ascii = new String(header, java.nio.charset.StandardCharsets.ISO_8859_1);
            boolean valid = switch (contentType.toLowerCase(Locale.ROOT)) {
                case "image/png" -> header.length >= 8 && java.util.Arrays.equals(java.util.Arrays.copyOf(header, 8),
                        new byte[]{(byte)137,80,78,71,13,10,26,10});
                case "image/jpeg", "image/jpg" -> header.length >= 3 && (header[0] & 255) == 255 && (header[1] & 255) == 216 && (header[2] & 255) == 255;
                case "image/gif" -> ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a");
                case "image/webp" -> ascii.startsWith("RIFF") && ascii.length() >= 16 && ascii.substring(8, 12).equals("WEBP") && ascii.substring(12, 15).equals("VP8");
                default -> false;
            };
            if (!valid) throw new IllegalArgumentException("파일 내용과 이미지 형식이 일치하지 않습니다.");
        } catch (IOException e) {
            throw new IllegalArgumentException("이미지 파일을 읽을 수 없습니다.");
        }
    }

    /**
     * Always derives the extension from the (already content-type-validated) upload, never from the
     * client-supplied original filename -- an attacker can name a file "shell.html" and still pass
     * validateImage by spoofing the Content-Type header, and a trusted-filename extension would then
     * get served back same-origin under that dangerous extension.
     */
    protected String extractExtension(String originalFilename, String contentType) {
        if (contentType == null) {
            return ".jpg";
        }

        return switch (contentType.toLowerCase(Locale.ROOT)) {
            case "image/png" -> ".png";
            case "image/gif" -> ".gif";
            case "image/webp" -> ".webp";
            case "image/jpeg", "image/jpg" -> ".jpg";
            default -> ".jpg";
        };
    }

    protected String getUploadDir() {
        return uploadDir;
    }

    protected String getUrlPrefix() {
        return urlPrefix;
    }
}
