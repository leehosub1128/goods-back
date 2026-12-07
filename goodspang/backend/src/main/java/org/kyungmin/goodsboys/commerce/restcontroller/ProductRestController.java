package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.ProductDto;
import org.kyungmin.goodsboys.commerce.dto.ProductQnaDto;
import org.kyungmin.goodsboys.commerce.service.ProductQnaService;
import org.kyungmin.goodsboys.commerce.service.ProductService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductRestController {

    private final ProductService productService;
    private final ProductQnaService productQnaService;

    @GetMapping("/page")
    public ApiResponse<org.kyungmin.goodsboys.common.response.PagedResult<ProductDto.ProductSummaryResponse>> getPage(
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="24") int size,
            @RequestParam(defaultValue="") String keyword, @RequestParam(defaultValue="") String category,
            @RequestParam(defaultValue="false") boolean popular) {
        return ApiResponse.success(productService.getPage(page, size, keyword, category, popular));
    }


    @GetMapping
    public ResponseEntity<ApiResponse<List<ProductDto.ProductSummaryResponse>>> getAllProduct() {
        return ResponseEntity.ok(ApiResponse.success(productService.getAllProduct()));
    }

    @GetMapping("/{productId}")
    public ResponseEntity<ApiResponse<ProductDto.ProductDetailResponse>> getProduct(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.success(productService.getPublicProduct(productId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProductDto.ProductDetailResponse>> createProduct(
            @Valid @RequestBody ProductDto.CreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(productService.createProduct(request)));
    }

    @PostMapping(
            value = "/{productId}/images/upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ApiResponse<ProductDto.ProductImageResponse>> uploadProductImage(
            @PathVariable Long productId,
            @RequestPart("file") MultipartFile file,
            @RequestPart(value = "metadata", required = false) ProductDto.ProductImageUploadRequest request
    ) {
        ProductDto.ProductImageUploadRequest metadata = request != null
                ? request
                : new ProductDto.ProductImageUploadRequest();

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(productService.uploadProductImage(productId, file, metadata)));
    }

    @GetMapping("/{productId}/qnas")
    public ResponseEntity<ApiResponse<List<ProductQnaDto.QnaResponse>>> getQnas(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.success(productQnaService.getQnas(productId)));
    }

    @PostMapping("/{productId}/qnas")
    public ResponseEntity<ApiResponse<ProductQnaDto.QnaResponse>> createQna(
            @PathVariable Long productId,
            @Valid @RequestBody ProductQnaDto.CreateQuestionRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(productQnaService.createQna(productId, request, memberId)));
    }
}
