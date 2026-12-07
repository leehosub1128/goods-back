package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.Notice;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDateTime;

public class NoticeDto {

    public record NoticeRequest(
            @NotBlank String title,
            @NotBlank String content,
            boolean pinned
    ) {
    }

    public record NoticeResponse(
            Long noticeId,
            Long storeId,
            Long writerId,
            String title,
            String content,
            boolean pinned,
            boolean hasPhoto,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            LocalDateTime readAt,
            Long readCount,
            Long targetCount
    ) {
        public static NoticeResponse from(Notice notice) {
            return from(notice, null, null, null);
        }

        public static NoticeResponse from(
                Notice notice,
                LocalDateTime readAt,
                Long readCount,
                Long targetCount
        ) {
            return new NoticeResponse(
                    notice.getNoticeId(),
                    notice.getStore().getStoreId(),
                    notice.getWriter().getMemberId(),
                    notice.getTitle(),
                    notice.getContent(),
                    notice.isPinned(),
                    notice.getPhotoStorageKey() != null,
                    notice.getCreatedAt(),
                    notice.getUpdatedAt(),
                    readAt,
                    readCount,
                    targetCount
            );
        }
    }

    public record NoticeReadResponse(
            Long noticeId,
            LocalDateTime readAt
    ) {
    }

    public record NoticeReceiptResponse(
            Long memberId,
            String memberName,
            LocalDateTime readAt
    ) {
    }
}
