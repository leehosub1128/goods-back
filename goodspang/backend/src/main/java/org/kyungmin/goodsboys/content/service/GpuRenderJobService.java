package org.kyungmin.goodsboys.content.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/** Small persistent queue for the single production VM and one RTX 6000 worker. */
@Service
public class GpuRenderJobService {
    private static final long LEASE_MILLIS = Duration.ofMinutes(15).toMillis();
    private final ObjectMapper mapper = new ObjectMapper();
    private final AiDesignDocumentRepository documents;
    private final AiDesignVersionRepository versions;
    private final DesignImageStorageService images;
    private final Path designDir;
    private final Path jobDir;
    private final String workerToken;
    private final String frontendHost;

    public GpuRenderJobService(AiDesignDocumentRepository documents,
                               AiDesignVersionRepository versions, DesignImageStorageService images,
                               UploadProperties uploads,
                               @Value("${gpu-render.worker-token:}") String workerToken,
                               @Value("${gpu-render.queue-dir:./private/gpu-render-jobs}") String queueDir,
                               @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.documents = documents;
        this.versions = versions;
        this.images = images;
        this.designDir = Path.of(uploads.getDesignDir()).toAbsolutePath().normalize();
        // Queue files contain claim tokens; never place them under the public upload root.
        this.jobDir = Path.of(queueDir).toAbsolutePath().normalize();
        if (jobDir.startsWith(designDir.getParent())) {
            throw new IllegalArgumentException("GPU queue must be outside the public uploads tree");
        }
        this.workerToken = workerToken;
        this.frontendHost = java.net.URI.create(frontendUrl).getHost();
    }

    public record Job(String id, Long memberId, String status, String model, String shirtColor,
                      String view, String artworkFile, String resultUrl, long createdAt,
                      long claimedAt, String claimId) {
        public Job withClaim(long now, String nextClaim) {
            return new Job(id, memberId, "RUNNING", model, shirtColor, view, artworkFile,
                    resultUrl, createdAt, now, nextClaim);
        }
        public Job withStatus(String nextStatus, String url) {
            return new Job(id, memberId, nextStatus, model, shirtColor, view, artworkFile,
                    url, createdAt, claimedAt, claimId);
        }
    }

    public record UserResult(String id, String status, String resultUrl) {
        static UserResult from(Job job) { return new UserResult(job.id(), job.status(), job.resultUrl()); }
    }

    public record WorkerJob(String id, String claimId, String model, String shirtColor, String view) {
        static WorkerJob from(Job job) {
            return new WorkerJob(job.id(), job.claimId(), job.model(), job.shirtColor(), job.view());
        }
    }

    public synchronized UserResult submit(String aiDesignId, Long memberId, String view) {
        requireEnabled();
        if (view == null || !List.of("front", "quarter", "side", "back").contains(view)) {
            throw new IllegalArgumentException("올바른 렌더링 시점을 선택해 주세요.");
        }
        AiDesignDocument document = documents.findById(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (!document.getMemberId().equals(memberId)) throw new CustomException(ErrorCode.ACCESS_DENIED);
        AiDesignVersion version = versions.findTopByAiDesignDocumentAiDesignIdOrderByVersionNoDesc(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        JsonNode design;
        try { design = mapper.readTree(version.getDesignJson()); }
        catch (IOException e) { throw new IllegalArgumentException("저장된 디자인 정보를 읽을 수 없습니다."); }
        if (!"human-preview".equals(design.path("mode").asText())) {
            throw new IllegalArgumentException("사람형 3D 디자인만 GPU로 렌더링할 수 있습니다.");
        }
        String model = design.path("modelType").asText();
        String color = design.path("shirtColor").asText().replace("#", "");
        if (!List.of("male", "female").contains(model) || !color.matches("[0-9a-fA-F]{6}")) {
            throw new IllegalArgumentException("저장된 모델 또는 티셔츠 색상이 올바르지 않습니다.");
        }
        String artwork = artworkFile(version.getPreviewImageUrl());
        if (!Files.isRegularFile(designDir.resolve(artwork))) {
            throw new IllegalArgumentException("저장된 디자인 이미지를 찾을 수 없습니다.");
        }
        List<Job> activeJobs = allJobs().stream()
                .filter(job -> job.status().equals("QUEUED") || job.status().equals("RUNNING")).toList();
        long active = activeJobs.stream().filter(job -> memberId.equals(job.memberId())).count();
        if (active >= 3) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "진행 중인 렌더링이 많습니다.");
        if (activeJobs.size() >= 100) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "GPU 작업 대기열이 가득 찼습니다.");
        Job job = new Job(UUID.randomUUID().toString(), memberId, "QUEUED", model, color.toLowerCase(),
                view, artwork, null, System.currentTimeMillis(), 0, null);
        write(job);
        return UserResult.from(job);
    }

    public synchronized UserResult get(String id, Long memberId) {
        Job job = read(id);
        if (!job.memberId().equals(memberId)) throw new CustomException(ErrorCode.ACCESS_DENIED);
        return UserResult.from(job);
    }

    public synchronized WorkerJob claim(String bearer) {
        authenticate(bearer);
        long now = System.currentTimeMillis();
        for (Job job : allJobs()) {
            if (job.status().equals("QUEUED") ||
                    (job.status().equals("RUNNING") && now - job.claimedAt() > LEASE_MILLIS)) {
                Job claimed = job.withClaim(now, UUID.randomUUID().toString());
                write(claimed);
                return WorkerJob.from(claimed);
            }
        }
        return null;
    }

    public synchronized Path artwork(String bearer, String id, String claimId) {
        Job job = requireClaim(bearer, id, claimId);
        Path path = designDir.resolve(job.artworkFile());
        if (!Files.isRegularFile(path)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return path;
    }

    public synchronized UserResult complete(String bearer, String id, String claimId, MultipartFile file) {
        Job job = requireClaim(bearer, id, claimId);
        if (!"image/png".equals(file.getContentType())) throw new IllegalArgumentException("PNG 결과만 허용됩니다.");
        String url = images.store(file, null);
        Job done = job.withStatus("DONE", url);
        write(done);
        return UserResult.from(done);
    }

    public synchronized void fail(String bearer, String id, String claimId) {
        Job job = requireClaim(bearer, id, claimId);
        write(job.withStatus("FAILED", null));
    }

    private Job requireClaim(String bearer, String id, String claimId) {
        authenticate(bearer);
        Job job = read(id);
        if (!job.status().equals("RUNNING") || claimId == null || !claimId.equals(job.claimId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "렌더링 작업이 만료되었습니다.");
        }
        return job;
    }

    private void requireEnabled() {
        if (workerToken == null || workerToken.length() < 32) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GPU 렌더링이 준비되지 않았습니다.");
        }
    }

    private void authenticate(String bearer) {
        requireEnabled();
        String candidate = bearer != null && bearer.startsWith("Bearer ") ? bearer.substring(7) : "";
        if (!MessageDigest.isEqual(workerToken.getBytes(StandardCharsets.UTF_8),
                candidate.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }

    private String artworkFile(String url) {
        if (url == null) throw new IllegalArgumentException("저장된 디자인 이미지가 없습니다.");
        java.net.URI uri;
        try { uri = java.net.URI.create(url); }
        catch (IllegalArgumentException e) { throw new IllegalArgumentException("저장된 디자인 이미지 주소가 올바르지 않습니다."); }
        if (uri.isAbsolute() && (!"https".equals(uri.getScheme()) || !frontendHost.equals(uri.getHost()))) {
            throw new IllegalArgumentException("외부 디자인 이미지 주소는 사용할 수 없습니다.");
        }
        String path = uri.getPath();
        if (path == null) throw new IllegalArgumentException("저장된 디자인 이미지 주소가 올바르지 않습니다.");
        if (path.startsWith("/api/")) path = path.substring(4);
        if (!path.matches("/uploads/design/[0-9a-fA-F-]{36}\\.png")) {
            throw new IllegalArgumentException("저장된 PNG 디자인 이미지만 렌더링할 수 있습니다.");
        }
        return path.substring("/uploads/design/".length());
    }

    private List<Job> allJobs() {
        if (!Files.isDirectory(jobDir)) return List.of();
        try (var files = Files.list(jobDir)) {
            return files.filter(path -> path.getFileName().toString().endsWith(".json"))
                    .map(path -> read(path.getFileName().toString().replace(".json", "")))
                    .sorted(Comparator.comparingLong(Job::createdAt)).toList();
        } catch (IOException e) { throw new IllegalStateException("GPU 작업 목록을 읽지 못했습니다.", e); }
    }

    private Job read(String id) {
        if (id == null || !id.matches("[0-9a-f-]{36}")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        try { return mapper.readValue(jobDir.resolve(id + ".json").toFile(), Job.class); }
        catch (java.nio.file.NoSuchFileException e) { throw new ResponseStatusException(HttpStatus.NOT_FOUND); }
        catch (IOException e) {
            if (!Files.exists(jobDir.resolve(id + ".json"))) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            throw new IllegalStateException("GPU 작업 정보를 읽지 못했습니다.", e);
        }
    }

    private void write(Job job) {
        try {
            Files.createDirectories(jobDir);
            // Claim IDs authorize result uploads, so keep queue contents private on Linux.
            try { Files.setPosixFilePermissions(jobDir, PosixFilePermissions.fromString("rwx------")); }
            catch (UnsupportedOperationException ignored) { /* Windows development filesystem. */ }
            Path temporary = Files.createTempFile(jobDir, job.id() + ".", ".tmp");
            try {
                mapper.writeValue(temporary.toFile(), job);
                Files.move(temporary, jobDir.resolve(job.id() + ".json"),
                        StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } finally { Files.deleteIfExists(temporary); }
        } catch (IOException e) { throw new IllegalStateException("GPU 작업 정보를 저장하지 못했습니다.", e); }
    }
}
