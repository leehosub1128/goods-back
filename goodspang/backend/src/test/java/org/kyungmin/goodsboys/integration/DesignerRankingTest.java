package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.content.entity.*;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Transactional(transactionManager = "commerceTransactionManager")
class DesignerRankingTest extends AbstractIntegrationTest {
    @Autowired AiDesignDocumentRepository documents;
    @Autowired ProductRepository products;
    @Autowired DesignDraftRepository drafts;
    @Autowired CustomProductRepository customs;
    @Autowired CustomProductLikeRepository likes;
    @Autowired DesignerFollowRepository follows;
    @Autowired ProductLikeRepository productLikes;
    @Autowired org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository versions;

    @Test void publicSectionsFilterProductStatusAndUseLatestBatchedDetails() throws Exception {
        var owner = memberRepository.findById(signUpAndLogin().memberId()).orElseThrow();
        String keyword = "visibility" + uniqueSuffix();
        ReflectionTestUtils.setField(owner, "nickname", keyword);
        memberRepository.flush();
        List<String> ids = new ArrayList<>();
        List<Long> versionIds = new ArrayList<>();
        try {
            for (ProductStatus status : ProductStatus.values()) {
                var product = products.saveAndFlush(Product.builder().name(status.name())
                        .basePrice(BigDecimal.TEN).salePrice(BigDecimal.TEN).status(status).build());
                String id = design(owner, product, DesignReviewStatus.APPROVED, ids);
                var document = documents.findById(id).orElseThrow();
                for (int version = 1; version <= 2; version++) {
                    versionIds.add(versions.saveAndFlush(AiDesignVersion.builder().aiDesignDocument(document)
                            .versionNo(version).designJson("{}").thumbnailUrl("version-" + version).build()).getAiDesignVersionId());
                }
                var draft = drafts.saveAndFlush(DesignDraft.builder().member(owner).product(product).aiDesignId(id).build());
                var old = customs.saveAndFlush(CustomProduct.builder().member(owner).product(product).designDraft(draft)
                        .status(CustomProductStatus.APPROVED).build());
                ReflectionTestUtils.setField(old, "detailDescription", "old");
                var latest = customs.saveAndFlush(CustomProduct.builder().member(owner).product(product).designDraft(draft)
                        .status(CustomProductStatus.APPROVED).build());
                ReflectionTestUtils.setField(latest, "detailDescription", "latest");
                ReflectionTestUtils.setField(latest, "publishedProductId", product.getProductId());
                customs.flush();
            }
            mockMvc.perform(get("/designers/" + owner.getMemberId()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.goodsCount").value(2))
                    .andExpect(jsonPath("$.data.designCount").value(2))
                    .andExpect(jsonPath("$.data.products[*].name", org.hamcrest.Matchers.containsInAnyOrder("SALE", "SOLD_OUT")))
                    .andExpect(jsonPath("$.data.designs[*].thumbnailUrl", org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is("version-2"))))
                    .andExpect(jsonPath("$.data.designs[*].detailDescription", org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is("latest"))));
            mockMvc.perform(get("/designers/page").param("keyword", keyword))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.items[0].goodsCount").value(2))
                    .andExpect(jsonPath("$.data.items[0].designCount").value(2))
                    .andExpect(jsonPath("$.data.items[0].featuredDesign.thumbnailUrl").value("version-2"));
            ReflectionTestUtils.setField(owner, "designerShowProductsSection", false);
            ReflectionTestUtils.setField(owner, "designerShowDesignsSection", false);
            memberRepository.flush();
            mockMvc.perform(get("/designers/" + owner.getMemberId()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.products").isEmpty())
                    .andExpect(jsonPath("$.data.designs").isEmpty())
                    .andExpect(jsonPath("$.data.goodsCount").value(0))
                    .andExpect(jsonPath("$.data.designCount").value(0));
        } finally {
            versions.deleteAllById(versionIds);
            documents.deleteAllById(ids);
        }
    }

    @Test void ranksBeforePaginationAndSelectsMostLikedApprovedDesign() throws Exception {
        var a = memberRepository.findById(signUpAndLogin().memberId()).orElseThrow();
        var b = memberRepository.findById(signUpAndLogin().memberId()).orElseThrow();
        var fan = memberRepository.findById(signUpAndLogin().memberId()).orElseThrow();
        String keyword = "rank" + uniqueSuffix();
        ReflectionTestUtils.setField(a, "nickname", keyword + "a");
        ReflectionTestUtils.setField(b, "nickname", keyword + "b");
        memberRepository.flush();
        Product product = products.saveAndFlush(Product.builder().name("Ranking test")
                .basePrice(BigDecimal.TEN).salePrice(BigDecimal.TEN).status(ProductStatus.SALE).build());
        follows.saveAllAndFlush(List.of(DesignerFollow.builder().followerMember(fan).followingMember(a).build(),
                DesignerFollow.builder().followerMember(fan).followingMember(b).build(),
                DesignerFollow.builder().followerMember(a).followingMember(b).build()));
        List<String> ids = new ArrayList<>();
        try {
            String popular = design(a, product, DesignReviewStatus.APPROVED, ids);
            String recent = design(a, product, DesignReviewStatus.APPROVED, ids);
            String pending = design(a, product, DesignReviewStatus.PENDING, ids);
            design(b, product, DesignReviewStatus.APPROVED, ids);
            addLikes(popular, a, product, List.of(fan, b));
            addLikes(recent, a, product, List.of(fan));
            addLikes(pending, a, product, List.of(fan, a, b));
            Product published = products.saveAndFlush(Product.builder().name("Published design")
                    .basePrice(BigDecimal.TEN).salePrice(BigDecimal.TEN).status(ProductStatus.SALE).build());
            var linked = customs.findTopByDesignDraftAiDesignIdOrderByCustomProductIdDesc(popular).orElseThrow();
            ReflectionTestUtils.setField(linked, "publishedProductId", published.getProductId());
            customs.flush();
            productLikes.saveAndFlush(ProductLike.builder().product(published).member(fan).build());
            mockMvc.perform(get("/designers/page").param("keyword", keyword).param("size", "1"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(2))
                    .andExpect(jsonPath("$.data.items[0].memberId").value(b.getMemberId()))
                    .andExpect(jsonPath("$.data.items[0].followerCount").value(2));
            mockMvc.perform(get("/designers/page").param("keyword", keyword).param("size", "1").param("page", "1"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].memberId").value(a.getMemberId()))
                    .andExpect(jsonPath("$.data.items[0].featuredDesign.aiDesignId").value(popular))
                    .andExpect(jsonPath("$.data.items[0].featuredDesignLikeCount").value(3));
            ReflectionTestUtils.setField(a, "designerShowDesignsSection", false);
            memberRepository.flush();
            mockMvc.perform(get("/designers/page").param("keyword", keyword + "a"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].featuredDesign").isEmpty());
        } finally { documents.deleteAllById(ids); }
    }

    private String design(Member owner, Product product, DesignReviewStatus status, List<String> ids) {
        String id = "ranking-" + uniqueSuffix();
        var document = AiDesignDocument.builder().aiDesignId(id).memberId(owner.getMemberId())
                .productId(product.getProductId()).latestVersionNo(1).build();
        document.updateReviewStatus(status);
        documents.saveAndFlush(document);
        ids.add(id);
        return id;
    }

    private void addLikes(String id, Member owner, Product product, List<Member> fans) {
        var draft = drafts.saveAndFlush(DesignDraft.builder().member(owner).product(product).aiDesignId(id).build());
        var custom = customs.saveAndFlush(CustomProduct.builder().member(owner).product(product)
                .designDraft(draft).status(CustomProductStatus.APPROVED).build());
        likes.saveAllAndFlush(fans.stream().map(fan -> CustomProductLike.builder().member(fan).customProduct(custom).build()).toList());
    }
}
