package org.kyungmin.goodsboys.content.service;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.repository.*;
import org.kyungmin.goodsboys.content.entity.*;
import org.kyungmin.goodsboys.content.util.DesignMetadataExtractor;
import org.springframework.data.domain.*;
import java.util.List;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class CustomDesignListingTest {
    final AiDesignDocumentRepository documents = mock(AiDesignDocumentRepository.class);
    final AiDesignVersionRepository versions = mock(AiDesignVersionRepository.class);
    final MemberRepository members = mock(MemberRepository.class);
    final CustomDesignService service = new CustomDesignService(documents, versions,
            mock(DesignImageStorageService.class), mock(DesignMetadataExtractor.class), members);

    @Test void noActiveAccountsMeansNoPublicContent() {
        assertThat(service.getApprovedDesigns(0, 24).items()).isEmpty();
        verifyNoInteractions(documents, versions);
    }

    @Test void filtersBeforePaginationAndFetchesVersionsOnce() {
        var doc = AiDesignDocument.builder().aiDesignId("a").memberId(2L).productId(1L).latestVersionNo(1).build();
        when(members.findActiveMemberIds()).thenReturn(List.of(2L));
        when(documents.findByMemberIdInAndReviewStatusOrderByUpdatedAtDescAiDesignIdDesc(eq(List.of(2L)), eq(DesignReviewStatus.APPROVED), any()))
                .thenReturn(new PageImpl<>(List.of(doc), PageRequest.of(0, 1), 3));
        when(versions.findLatestForDesigns(List.of("a"))).thenReturn(List.of());
        var result = service.getApprovedDesigns(0, 1);
        assertThat(result.totalElements()).isEqualTo(3);
        assertThat(result.items()).hasSize(1);
        verify(versions).findLatestForDesigns(List.of("a"));
        verifyNoMoreInteractions(versions);
    }
}
