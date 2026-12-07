package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.commerce.service.*;
import org.kyungmin.goodsboys.commerce.dto.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.mock.web.MockMultipartFile;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Transactional("commerceTransactionManager")
class RetailSafetyRegressionTest extends AbstractIntegrationTest {
    @Autowired ProductRepository products;
    @Autowired ProductService productService;
    @Autowired MemberService memberService;
    @Autowired AdminService adminService;
    @Autowired OrderService orderService;
    @Autowired DesignDraftRepository drafts;
    @Autowired CustomProductRepository customs;
    @Autowired OrderItemRepository orderItems;
    @Autowired org.kyungmin.goodsboys.commerce.config.CommerceProductCatalogInitializer catalog;

    private Product product(ProductStatus status, String tag) {
        return products.saveAndFlush(Product.builder().name("Safety fixture").hashtags(tag)
                .basePrice(new BigDecimal("10000")).salePrice(new BigDecimal("10000")).status(status).build());
    }

    @Test void hiddenProductsAreNotPublicAndHashtagsAreSearchable() throws Exception {
        String tag = uniqueSuffix();
        Product visible = product(ProductStatus.SALE, tag);
        Product hidden = product(ProductStatus.HIDDEN, tag);
        Product waiting = product(ProductStatus.REVIEW_WAITING, tag);
        var page = products.search(tag, "", false, org.springframework.data.domain.PageRequest.of(0, 10));
        assertEquals(1, page.getTotalElements());
        assertEquals(visible.getProductId(), page.getContent().getFirst().getProductId());
        assertTrue(productService.getAllProduct().stream().noneMatch(p -> p.getProductId().equals(hidden.getProductId())));
        mockMvc.perform(get("/products/" + hidden.getProductId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/products/" + waiting.getProductId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/products/" + visible.getProductId())).andExpect(status().isOk());
    }

    @Test void keycapKeyringsAreListedOnceWithDistinctPhotosAndSalePrices() {
        catalog.run(null);
        var keycaps = products.search("키캡", "키링", false, org.springframework.data.domain.PageRequest.of(0, 24));
        assertEquals(3, keycaps.getTotalElements());
        assertEquals(3, keycaps.stream().map(Product::getThumbnailUrl).distinct().count());
        for (Product product : keycaps) {
            assertEquals(ProductStatus.SALE, product.getStatus());
            assertTrue(product.isShowcaseOnly());
            assertEquals(0, BigDecimal.valueOf(7900).compareTo(product.getSalePrice()));
        }
    }

    @Test void retiringOfficialPaperPrintsPreservesRowsAndOtherArtists() throws Exception {
        String image = "/images/retail/gp26-design-01.svg";
        for (String tag : List.of("#GP26컬렉션 #gp26-design-01", "#독립작가")) {
            products.saveAndFlush(Product.builder().name("포스터").thumbnailUrl(image).hashtags(tag)
                    .basePrice(BigDecimal.TEN).salePrice(BigDecimal.TEN).status(ProductStatus.SOLD_OUT).build());
        }
        catalog.run(null);
        catalog.run(null);
        var visible = products.search("포스터", "", false, org.springframework.data.domain.PageRequest.of(0, 30));
        assertTrue(visible.stream().anyMatch(p -> "#독립작가".equals(p.getHashtags())));
        assertFalse(visible.stream().anyMatch(p -> "#GP26컬렉션 #gp26-design-01".equals(p.getHashtags())));
        assertTrue(products.findAll().stream().anyMatch(p -> "#GP26컬렉션 #gp26-design-01".equals(p.getHashtags())));
    }

    @Test void avatarUploadCannotDeleteAUserSuppliedPreviousFile() throws Exception {
        var account = signUpAndLogin();
        Path victim = Path.of("build/test-uploads/profile", "victim-" + uniqueSuffix() + ".png");
        Files.createDirectories(victim.getParent());
        Files.writeString(victim, "owned by someone else");
        try {
            var request = objectMapper.convertValue(Map.of("profileImageUrl", "/uploads/profile/" + victim.getFileName()), MemberDto.UpdateProfileImageRequest.class);
            memberService.updateProfileImage(account.memberId(), account.memberId(), request);
            byte[] png = java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=");
            memberService.uploadProfileImage(account.memberId(), account.memberId(), new MockMultipartFile("file", "avatar.png", "image/png", png));
            assertEquals("owned by someone else", Files.readString(victim));
        } finally {
            Files.deleteIfExists(victim);
        }
    }

    @Test void completedPricingUpdatesSaleAndOrdersRetainPublishedDesign() throws Exception {
        var account = signUpAndLogin();
        Member owner = memberRepository.findById(account.memberId()).orElseThrow();
        Product base = product(ProductStatus.SALE, "base");
        Product published = product(ProductStatus.SALE, "published");
        DesignDraft draft = drafts.saveAndFlush(DesignDraft.builder().member(owner).product(base)
                .aiDesignId("safety-" + uniqueSuffix()).title("Saved artwork").build());
        CustomProduct custom = customs.saveAndFlush(CustomProduct.builder().member(owner).product(base)
                .designDraft(draft).finalImageUrl("/uploads/design/original.png").build());
        custom.setDesignSnapshot("{\"artwork\":\"original\"}", 1);
        custom.publish(published.getProductId());
        var pricing = objectMapper.convertValue(Map.of("customProductId", custom.getCustomProductId(),
                "baseProductPrice", 10000, "designWorkPrice", 15000, "extraOptionPrice", 0,
                "finalPrice", 25000, "pricingStatus", "COMPLETED"), AdminDto.CreatePricingRequest.class);
        adminService.createPricing(pricing, owner.getMemberId());
        assertEquals(0, new BigDecimal("25000").compareTo(custom.getFinalPrice()));
        assertEquals(0, new BigDecimal("25000").compareTo(published.getSalePrice()));
        var request = objectMapper.convertValue(Map.of("receiverName", "Buyer", "receiverPhone", "01000000000",
                "postalCode", "12345", "address1", "Test address", "items", List.of(Map.of(
                        "productId", published.getProductId(), "quantity", 1, "unitPrice", 1, "productNameSnapshot", "untrusted"))), OrderDto.CreateOrderRequest.class);
        var order = orderService.createOrder(owner.getMemberId(), request);
        var item = orderItems.findByOrderOrderIdOrderByCreatedAtAsc(order.getOrderId()).getFirst();
        assertEquals(custom.getDesignSnapshotJson(), item.getDesignSnapshotJson());
        assertEquals(custom.getFinalImageUrl(), item.getDesignPreviewImageUrl());
        assertEquals(0, new BigDecimal("25000").compareTo(item.getUnitPrice()));
        custom.setDesignSnapshot("{\"artwork\":\"changed\"}", 2);
        published.changeSalePrice(new BigDecimal("30000"));
        assertEquals("{\"artwork\":\"original\"}", item.getDesignSnapshotJson());
        assertEquals(0, new BigDecimal("25000").compareTo(item.getUnitPrice()));
    }
}
