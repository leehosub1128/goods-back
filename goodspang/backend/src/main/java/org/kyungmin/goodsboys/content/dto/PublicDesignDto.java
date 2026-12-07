package org.kyungmin.goodsboys.content.dto;

import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;

import java.time.LocalDateTime;

public final class PublicDesignDto {
    private PublicDesignDto() {}

    public record DesignCardResponse(
            String aiDesignId,
            Long memberId,
            String designName,
            String designType,
            String goodsType,
            String previewImageUrl,
            String thumbnailUrl,
            LocalDateTime updatedAt
    ) {
        public static DesignCardResponse from(AiDesignDocument document, AiDesignVersion version) {
            return new DesignCardResponse(
                    document.getAiDesignId(),
                    document.getMemberId(),
                    version == null ? null : version.getDesignName(),
                    version == null ? null : version.getDesignType(),
                    version == null ? null : version.getGoodsType(),
                    version == null ? null : version.getPreviewImageUrl(),
                    version == null ? null : version.getThumbnailUrl(),
                    document.getUpdatedAt()
            );
        }
    }
}
