package org.kyungmin.goodsboys.commerce.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.entity.ContentReport.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.content.entity.*;
import org.kyungmin.goodsboys.content.repository.*;
import org.springframework.data.domain.*;
import org.mockito.ArgumentCaptor;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ContentReportServiceTest {
    private final ContentReportRepository reports = mock(ContentReportRepository.class);
    private final ProductRepository products = mock(ProductRepository.class);
    private final CustomProductRepository customProducts = mock(CustomProductRepository.class);
    private final MemberRepository members = mock(MemberRepository.class);
    private final AiDesignDocumentRepository designs = mock(AiDesignDocumentRepository.class);
    private final AiDesignVersionRepository versions = mock(AiDesignVersionRepository.class);
    private final MemberRoleRepository roles = mock(MemberRoleRepository.class);
    private final AccountModerationRepository moderation = mock(AccountModerationRepository.class);
    private final ContentReportService service = new ContentReportService(reports, products, customProducts, members, designs, versions, roles, moderation);

    @BeforeEach void setup() {
        when(members.findByIdForUpdate(1L)).thenReturn(Optional.of(mock(Member.class)));
        when(reports.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private ContentReport captured() {
        var captor = ArgumentCaptor.forClass(ContentReport.class);
        verify(reports).save(captor.capture());
        return captor.getValue();
    }

    @Test void capturesDesignerPublicEvidenceWithoutPrivateMemberData() {
        var member = mock(Member.class);
        when(member.getMemberId()).thenReturn(7L);
        when(member.getNickname()).thenReturn("original");
        when(member.getDesignerBio()).thenReturn("<script>evidence</script>");
        when(members.findById(7L)).thenReturn(Optional.of(member));
        service.create(1L, new ContentReportService.Create(TargetType.DESIGNER, " 007 ", Reason.ABUSE, "detail"));
        var report = captured();
        when(member.getDesignerBio()).thenReturn("edited");
        report.process(Status.RESOLVED, "reviewed", 9L);
        assertThat(report.getOwnerIdSnapshot()).isEqualTo(7L);
        assertThat(report.getTargetId()).isEqualTo("7");
        assertThat(report.getEvidenceSnapshot()).contains("original", "<script>evidence</script>").doesNotContain("edited", "password", "email");
    }

    @Test void capturesProductAndOriginalMapping() {
        var product = Product.builder().name("original product").description("original description").thumbnailUrl("image").build();
        var mapping = mock(CustomProduct.class);
        var member = mock(Member.class);
        when(member.getMemberId()).thenReturn(7L);
        when(mapping.getMember()).thenReturn(member);
        when(products.findById(8L)).thenReturn(Optional.of(product));
        when(customProducts.findByPublishedProductId(8L)).thenReturn(Optional.of(mapping));
        service.create(1L, new ContentReportService.Create(TargetType.PRODUCT, "8", Reason.SPAM, null));
        assertThat(captured().getOwnerIdSnapshot()).isEqualTo(7L);
        assertThat(captured().getEvidenceSnapshot()).contains("original product", "original description", "image");
    }

    @Test void capturesExactDesignVersionIncludingDocumentContent() {
        var design = AiDesignDocument.builder().aiDesignId("design").memberId(7L).productId(8L).latestVersionNo(3).build();
        var version = AiDesignVersion.builder().versionNo(3).designName("original").designJson("{\"text\":\"evidence\"}").canvasJson("canvas").build();
        when(designs.findById("design")).thenReturn(Optional.of(design));
        when(versions.findByAiDesignDocumentAiDesignIdAndVersionNo("design", 3)).thenReturn(Optional.of(version));
        service.create(1L, new ContentReportService.Create(TargetType.DESIGN, "design", Reason.COPYRIGHT, null));
        design.updateLatestVersionNo(4);
        assertThat(captured().getOwnerIdSnapshot()).isEqualTo(7L);
        assertThat(captured().getEvidenceSnapshot()).contains("\"versionNo\":3", "evidence", "canvas", "original");
    }

    @ParameterizedTest @EnumSource(TargetType.class)
    void listAndModerationUseCapturedOwnerWithoutLookingUpChangedOrDeletedContent(TargetType type) {
        var report = new ContentReport(1L, type, "8", Reason.SPAM, null, 7L, "original evidence");
        when(reports.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(report)));
        var member = mock(Member.class);
        when(member.getStatus()).thenReturn(MemberStatus.ACTIVE);
        when(members.findById(7L)).thenReturn(Optional.of(member));
        when(members.findByIdForUpdate(7L)).thenReturn(Optional.of(member));
        when(roles.findRoleNamesForMemberStatus(9L, MemberStatus.ACTIVE)).thenReturn(List.of(RoleName.ADMIN));
        when(reports.findById(2L)).thenReturn(Optional.of(report));
        var view = service.list(null, 0).getContent().getFirst();
        assertThat(view.ownerId()).isEqualTo(7L);
        assertThat(view.evidenceSnapshot()).isEqualTo("original evidence");
        service.process(9L, 2L, new ContentReportService.Process(Status.RESOLVED, "reviewed", 0L, Action.SUSPEND));
        verify(member).changeStatus(MemberStatus.INACTIVE);
        verifyNoInteractions(products, customProducts, designs, versions);
    }

    @ParameterizedTest @EnumSource(value = TargetType.class, names = {"PRODUCT", "DESIGN"})
    void legacyMutableTargetsAreReviewableButCannotSanctionCurrentOwner(TargetType type) {
        var report = new ContentReport(1L, type, "8", Reason.SPAM, null);
        when(reports.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(report)));
        when(reports.findById(2L)).thenReturn(Optional.of(report));
        when(roles.findRoleNamesForMemberStatus(9L, MemberStatus.ACTIVE)).thenReturn(List.of(RoleName.ADMIN));
        var view = service.list(null, 0).getContent().getFirst();
        assertThat(view.ownerId()).isNull();
        assertThat(view.canModerate()).isFalse();
        assertThatThrownBy(() -> service.process(9L, 2L, new ContentReportService.Process(Status.RESOLVED, "reviewed", 0L, Action.DELETE)))
                .isInstanceOf(IllegalArgumentException.class);
        service.process(9L, 2L, new ContentReportService.Process(Status.DISMISSED, "reviewed", 0L, Action.NONE));
        assertThat(report.getStatus()).isEqualTo(Status.DISMISSED);
        verifyNoInteractions(products, customProducts, designs);
        verify(moderation, never()).save(any());
    }

    @Test void legacyDesignerUsesStableIdAndMalformedIdsDoNotBreakList() {
        var legacy = new ContentReport(1L, TargetType.DESIGNER, "7", Reason.SPAM, null);
        var malformed = new ContentReport(1L, TargetType.DESIGNER, "invalid", Reason.SPAM, null);
        var unknown = new ContentReport(1L, TargetType.PRODUCT, "8", Reason.SPAM, null, null, "captured without owner");
        when(reports.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(legacy, malformed, unknown)));
        var views = service.list(null, 0).getContent();
        assertThat(views.get(0).ownerId()).isEqualTo(7L);
        assertThat(views.get(1).ownerId()).isNull();
        assertThat(views.get(2).ownerId()).isNull();
        assertThat(views).allMatch(v -> !v.canModerate());
        verifyNoInteractions(customProducts, designs);
    }
}
