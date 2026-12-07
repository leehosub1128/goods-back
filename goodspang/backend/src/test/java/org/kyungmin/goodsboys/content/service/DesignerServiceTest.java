package org.kyungmin.goodsboys.content.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.content.entity.*;
import org.kyungmin.goodsboys.content.repository.*;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DesignerServiceTest {
    private final AiDesignDocumentRepository documents = mock(AiDesignDocumentRepository.class);
    private final AiDesignVersionRepository versions = mock(AiDesignVersionRepository.class);
    private final MemberRepository members = mock(MemberRepository.class);
    private final ProductRepository products = mock(ProductRepository.class);
    private final DesignerFollowRepository follows = mock(DesignerFollowRepository.class);
    private final CustomProductRepository customs = mock(CustomProductRepository.class);
    private final CustomProductLikeRepository likes = mock(CustomProductLikeRepository.class);
    private final DesignerService service = new DesignerService(documents, versions, members, products, follows, customs, likes);

    @ParameterizedTest
    @ValueSource(ints = {1, 20})
    void listingUsesOneBatchPerRepositoryRegardlessOfDesignerCount(int size) {
        var ids = IntStream.rangeClosed(1, size).mapToObj(i -> (long) i).toList();
        var designs = ids.stream().map(id -> design("d" + id, id, 10L)).toList();
        var designIds = designs.stream().map(AiDesignDocument::getAiDesignId).toList();
        when(documents.findDesignerIds(DesignReviewStatus.APPROVED)).thenReturn(ids);
        when(follows.rankDesignerIds(eq(ids), eq(""), eq(MemberStatus.ACTIVE), any()))
                .thenReturn(new PageImpl<>(ids));
        when(members.findAllById(ids)).thenReturn(ids.reversed().stream().map(id -> member(id, true, true)).toList());
        when(documents.findByMemberIdInAndReviewStatusOrderByUpdatedAtDesc(ids, DesignReviewStatus.APPROVED)).thenReturn(designs);
        when(products.findPublicByIds(Set.of(10L))).thenReturn(List.of(product(10L)));
        when(likes.countForDesigns(designIds)).thenReturn(List.<Object[]>of(new Object[]{1L, "d1", 2L}));
        when(likes.countPublishedLikesForDesigns(designIds)).thenReturn(List.<Object[]>of(
                new Object[]{1L, "d1", 3L}, new Object[]{999L, "d1", 100L}));
        when(follows.countForDesigners(ids)).thenReturn(List.<Object[]>of(new Object[]{1L, 7L}));
        var first = designs.getFirst();
        when(versions.findLatestForDesigns(anyList())).thenReturn(List.of(AiDesignVersion.builder()
                .aiDesignDocument(first).versionNo(2).thumbnailUrl("latest.png").build()));

        var cards = service.getDesignerCards();

        assertThat(cards).extracting(c -> c.getMemberId()).containsExactlyElementsOf(ids);
        assertThat(cards.getFirst().getFollowerCount()).isEqualTo(7);
        assertThat(cards.getFirst().getFeaturedDesignLikeCount()).isEqualTo(5);
        assertThat(cards.getFirst().getLatestDesignThumbnailUrl()).isEqualTo("latest.png");
        verify(documents).findDesignerIds(DesignReviewStatus.APPROVED);
        verify(documents).findByMemberIdInAndReviewStatusOrderByUpdatedAtDesc(ids, DesignReviewStatus.APPROVED);
        verify(members).findAllById(ids);
        verify(products).findPublicByIds(Set.of(10L));
        verify(follows).rankDesignerIds(eq(ids), eq(""), eq(MemberStatus.ACTIVE), any());
        verify(follows).countForDesigners(ids);
        verify(likes).countForDesigns(designIds);
        verify(likes).countPublishedLikesForDesigns(designIds);
        verify(versions).findLatestForDesigns(argThat(batch -> batch.size() == size && batch.containsAll(designIds)));
        verify(customs).findLatestForDesigns(anyList());
        verifyNoMoreInteractions(documents, versions, members, products, follows, customs, likes);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void detailHonorsIndependentSectionVisibility(boolean showDesigns) {
        when(members.findById(1L)).thenReturn(Optional.of(member(1L, !showDesigns, showDesigns)));
        when(documents.findByMemberIdAndReviewStatusOrderByUpdatedAtDesc(1L, DesignReviewStatus.APPROVED))
                .thenReturn(List.of(design("public", 1L, 10L), design("hidden", 1L, 11L)));
        when(products.findPublicByIds(Set.of(10L, 11L))).thenReturn(List.of(product(10L)));
        var published = mock(CustomProduct.class);
        when(published.getPublishedProductId()).thenReturn(12L);
        when(customs.findByMemberMemberIdAndPublishedProductIdIsNotNull(1L)).thenReturn(List.of(published));
        when(products.findPublicByIds(Set.of(12L))).thenReturn(List.of());

        var detail = service.getDesignerDetail(1L);

        assertThat(detail.getDesignCount()).isEqualTo(showDesigns ? 1 : 0);
        assertThat(detail.getGoodsCount()).isEqualTo(showDesigns ? 0 : 1);
        assertThat(detail.getDesigns()).hasSize(showDesigns ? 1 : 0);
        assertThat(detail.getProducts()).hasSize(showDesigns ? 0 : 1);
        if (showDesigns) {
            assertThat(detail.getDesigns().getFirst().getAiDesignId()).isEqualTo("public");
            verify(versions).findLatestForDesigns(List.of("public"));
        } else {
            verifyNoInteractions(versions);
        }
    }

    @Test
    void hiddenCardSectionsHaveNoCountsFeaturedDesignOrThumbnail() {
        var ids = List.of(1L);
        when(documents.findDesignerIds(DesignReviewStatus.APPROVED)).thenReturn(ids);
        when(follows.rankDesignerIds(eq(ids), eq("name"), eq(MemberStatus.ACTIVE), any()))
                .thenReturn(new PageImpl<>(ids, PageRequest.of(0, 1), 3));
        when(members.findAllById(ids)).thenReturn(List.of(member(1L, false, false)));
        when(documents.findByMemberIdInAndReviewStatusOrderByUpdatedAtDesc(ids, DesignReviewStatus.APPROVED))
                .thenReturn(List.of(design("d1", 1L, 10L)));
        when(products.findPublicByIds(Set.of(10L))).thenReturn(List.of(product(10L)));
        var page = service.getPage(0, 1, " name ");
        var card = page.items().getFirst();
        assertThat(page.totalElements()).isEqualTo(3);
        assertThat(card.getDesignCount()).isZero();
        assertThat(card.getGoodsCount()).isZero();
        assertThat(card.getFeaturedDesign()).isNull();
        assertThat(card.getFeaturedDesignLikeCount()).isZero();
        assertThat(card.getLatestDesignThumbnailUrl()).isNull();
        assertThat(card.getHeadline()).isEqualTo("Custom design portfolio with 0 works");
        verifyNoInteractions(versions, likes, customs);
    }

    @Test
    void emptyListingDoesNotRunBatchQueries() {
        assertThat(service.getDesignerCards()).isEmpty();
        verifyNoInteractions(members, products, versions, customs, follows, likes);
    }

    private Member member(Long id, boolean showProducts, boolean showDesigns) {
        var member = Member.builder().status(MemberStatus.ACTIVE).nickname("designer" + id).build();
        ReflectionTestUtils.setField(member, "memberId", id);
        ReflectionTestUtils.setField(member, "designerShowProductsSection", showProducts);
        ReflectionTestUtils.setField(member, "designerShowDesignsSection", showDesigns);
        return member;
    }

    private Product product(Long id) {
        var product = Product.builder().name("Public product").status(ProductStatus.SALE).build();
        ReflectionTestUtils.setField(product, "productId", id);
        return product;
    }

    private AiDesignDocument design(String id, Long memberId, Long productId) {
        return AiDesignDocument.builder().aiDesignId(id).memberId(memberId).productId(productId).latestVersionNo(1).build();
    }
}
