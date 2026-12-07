package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.ProductDto;
import org.kyungmin.goodsboys.commerce.entity.Category;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductImage;
import org.kyungmin.goodsboys.common.file.ProductImageStorageService;
import org.kyungmin.goodsboys.commerce.repository.CategoryRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductImageRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductLikeRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ProductImageRepository productImageRepository;
    private final ProductLikeRepository productLikeRepository;
    private final ProductImageStorageService productImageStorageService;

    public org.kyungmin.goodsboys.common.response.PagedResult<ProductDto.ProductSummaryResponse> getPage(int page, int size, String keyword, String category, boolean popular) {
        if (keyword.length() > 100 || category.length() > 100) throw new IllegalArgumentException("검색어가 너무 깁니다.");
        var result = productRepository.search(keyword, category, popular, org.kyungmin.goodsboys.common.response.PagedResult.request(page, size));
        Map<Long, Long> counts = result.isEmpty() ? Map.of() : productLikeRepository.countForProducts(result.stream().map(Product::getProductId).toList()).stream()
                .collect(Collectors.toMap(ProductLikeRepository.ProductLikeCount::getProductId, ProductLikeRepository.ProductLikeCount::getLikeCount));
        return org.kyungmin.goodsboys.common.response.PagedResult.from(result.map(p -> ProductDto.ProductSummaryResponse.from(p, counts.getOrDefault(p.getProductId(), 0L))));
    }

    public List<ProductDto.ProductSummaryResponse> getAllProduct() {
        Map<Long, Long> likeCounts = productLikeRepository.countByProduct().stream()
                .collect(Collectors.toMap(
                        ProductLikeRepository.ProductLikeCount::getProductId,
                        ProductLikeRepository.ProductLikeCount::getLikeCount));

        return productRepository.findAll()
                .stream()
                .filter(this::isPublic)
                .map(product -> ProductDto.ProductSummaryResponse.from(
                        product,
                        likeCounts.getOrDefault(product.getProductId(), 0L)))
                .toList();
    }

    private boolean isPublic(Product product) {
        return product.getStatus() == org.kyungmin.goodsboys.commerce.entity.ProductStatus.SALE
                || product.getStatus() == org.kyungmin.goodsboys.commerce.entity.ProductStatus.SOLD_OUT;
    }

    public ProductDto.ProductDetailResponse getPublicProduct(Long productId) {
        Product product = productRepository.findById(productId)
                .filter(this::isPublic)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        return getProduct(product.getProductId());
    }

    public ProductDto.ProductDetailResponse getProduct(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        List<ProductDto.ProductImageResponse> images = productImageRepository
                .findByProductProductIdOrderBySortOrderAsc(productId)
                .stream()
                .map(this::toImageResponse)
                .toList();

        return ProductDto.ProductDetailResponse.builder()
                .productId(product.getProductId())
                .name(product.getName())
                .description(product.getDescription())
                .hashtags(product.getHashtags())
                .categoryId(product.getCategory() != null ? product.getCategory().getCategoryId() : null)
                .categoryName(product.getCategory() != null ? product.getCategory().getName() : null)
                .basePrice(product.getBasePrice())
                .salePrice(product.getSalePrice())
                .status(product.getStatus())
                .thumbnailUrl(product.getThumbnailUrl())
                .likeCount(productLikeRepository.countByProductProductId(productId))
                .images(images)
                .createdAt(product.getCreatedAt())
                .updatedAt(product.getUpdatedAt())
                .build();
    }

    @Transactional
    public ProductDto.ProductDetailResponse createProduct(ProductDto.CreateRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        Product product = Product.builder()
                .name(request.getName())
                .description(request.getDescription())
                .hashtags(normalizeHashtags(request.getHashtags()))
                .category(category)
                .basePrice(request.getBasePrice())
                .salePrice(request.getSalePrice())
                .status(request.getStatus())
                .thumbnailUrl(request.getThumbnailUrl())
                .build();

        Product savedProduct = productRepository.save(product);
        return getProduct(savedProduct.getProductId());
    }

    @Transactional
    public ProductDto.ProductImageResponse uploadProductImage(Long productId,
                                                              MultipartFile file,
                                                              ProductDto.ProductImageUploadRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        String imageUrl = productImageStorageService.store(file, request.getOldImageUrl());

        ProductImage productImage = productImageRepository.save(ProductImage.builder()
                .product(product)
                .imageUrl(imageUrl)
                .sortOrder(request.getSortOrder())
                .thumbnail(request.isThumbnail())
                .build());

        return toImageResponse(productImage);
    }

    private ProductDto.ProductImageResponse toImageResponse(ProductImage image) {
        return ProductDto.ProductImageResponse.builder()
                .productImageId(image.getProductImageId())
                .imageUrl(image.getImageUrl())
                .sortOrder(image.getSortOrder())
                .thumbnail(image.isThumbnail())
                .build();
    }

    public static String normalizeHashtags(String hashtags) {
        if (hashtags == null || hashtags.isBlank()) {
            return null;
        }

        String normalized = java.util.Arrays.stream(hashtags.split("[,\\s]+"))
                .map(String::trim)
                .filter(tag -> !tag.isBlank())
                .map(tag -> tag.replaceFirst("^#+", ""))
                .filter(tag -> !tag.isBlank())
                .distinct()
                .map(tag -> "#" + tag)
                .reduce((left, right) -> left + " " + right)
                .orElse(null);

        if (normalized == null) {
            return null;
        }
        return normalized.length() > 500 ? normalized.substring(0, 500) : normalized;
    }
}
