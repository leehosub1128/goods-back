package org.kyungmin.goodsboys.content.restcontroller;

import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.content.service.GpuRenderJobService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/gpu-render")
public class GpuRenderRestController {
    private final GpuRenderJobService jobs;

    public GpuRenderRestController(GpuRenderJobService jobs) { this.jobs = jobs; }

    public record RenderRequest(String view) {}
    public record FailedRequest(String claimId) {}

    @PostMapping("/designs/{aiDesignId}/jobs")
    public ResponseEntity<ApiResponse<GpuRenderJobService.UserResult>> submit(
            @PathVariable String aiDesignId, @RequestBody RenderRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(ApiResponse.success(jobs.submit(aiDesignId, memberId, request == null ? null : request.view())));
    }

    @GetMapping("/jobs/{id}")
    public ApiResponse<GpuRenderJobService.UserResult> get(@PathVariable String id,
            @AuthenticationPrincipal JwtUserPrincipal principal) {
        return ApiResponse.success(jobs.get(id, JwtUserPrincipal.requireMemberId(principal)));
    }

    @PostMapping("/worker/claim")
    public ApiResponse<GpuRenderJobService.WorkerJob> claim(@RequestHeader(value = "Authorization", required = false) String token) {
        return ApiResponse.success(jobs.claim(token));
    }

    @GetMapping(value = "/worker/jobs/{id}/artwork", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<FileSystemResource> artwork(@RequestHeader(value = "Authorization", required = false) String token,
            @PathVariable String id, @RequestHeader("X-Render-Claim") String claimId) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
                .body(new FileSystemResource(jobs.artwork(token, id, claimId)));
    }

    @PostMapping(value = "/worker/jobs/{id}/complete", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<GpuRenderJobService.UserResult> complete(
            @RequestHeader(value = "Authorization", required = false) String token,
            @PathVariable String id, @RequestPart String claimId, @RequestPart MultipartFile file) {
        return ApiResponse.success(jobs.complete(token, id, claimId, file));
    }

    @PostMapping("/worker/jobs/{id}/fail")
    public ApiResponse<Void> fail(@RequestHeader(value = "Authorization", required = false) String token,
            @PathVariable String id, @RequestBody FailedRequest request) {
        jobs.fail(token, id, request == null ? null : request.claimId());
        return ApiResponse.success(null);
    }
}
