package org.kyungmin.goodsboys.content.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.common.response.PagedResult;
import org.kyungmin.goodsboys.content.dto.CustomDesignDto;
import org.kyungmin.goodsboys.content.dto.PublicDesignDto;
import org.kyungmin.goodsboys.content.service.CustomDesignService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/designs")
@RequiredArgsConstructor
public class DesignRestController {

    private final CustomDesignService customDesignService;

    @GetMapping("/marketplace")
    public ResponseEntity<ApiResponse<PagedResult<PublicDesignDto.DesignCardResponse>>> getApprovedDesigns(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size
    ) {
        return ResponseEntity.ok(ApiResponse.success(customDesignService.getApprovedDesigns(page, size)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CustomDesignDto.DesignDocumentResponse>> createDocument(
            @Valid @RequestBody CustomDesignDto.CreateDocumentRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(customDesignService.createDocument(request, memberId)));
    }

    @GetMapping("/{aiDesignId}")
    public ResponseEntity<ApiResponse<CustomDesignDto.DesignDocumentResponse>> getDocument(
            @PathVariable String aiDesignId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(customDesignService.getDocument(aiDesignId, memberId)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CustomDesignDto.DesignDocumentResponse>>> getDocumentsByMember(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(customDesignService.getDocumentsByMember(memberId)));
    }

    @PostMapping("/{aiDesignId}/versions")
    public ResponseEntity<ApiResponse<CustomDesignDto.DesignVersionResponse>> saveVersion(
            @PathVariable String aiDesignId,
            @Valid @RequestBody CustomDesignDto.SaveVersionRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(customDesignService.saveVersion(aiDesignId, request, memberId)));
    }

    @GetMapping("/{aiDesignId}/versions")
    public ResponseEntity<ApiResponse<List<CustomDesignDto.DesignVersionResponse>>> getVersions(
            @PathVariable String aiDesignId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(customDesignService.getVersions(aiDesignId, memberId)));
    }

    @DeleteMapping("/{aiDesignId}")
    public ResponseEntity<ApiResponse<Void>> deleteDocument(
            @PathVariable String aiDesignId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        customDesignService.deleteDocument(aiDesignId, memberId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping(
            value = "/images/upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ApiResponse<CustomDesignDto.DesignImageUploadResponse>> uploadDesignImage(
            @RequestPart("file") MultipartFile file,
            @RequestPart(value = "oldImageUrl", required = false) String oldImageUrl
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(customDesignService.uploadDesignImage(file, oldImageUrl)));
    }

    @PostMapping(
            value = "/{aiDesignId}/completed/upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ApiResponse<CustomDesignDto.CompletedDesignSaveResponse>> uploadCompletedDesign(
            @PathVariable String aiDesignId,
            @RequestPart("file") MultipartFile file,
            @RequestPart(value = "designJson", required = false) String designJson,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(customDesignService.saveCompletedDesign(aiDesignId, file, designJson, memberId)));
    }
}
