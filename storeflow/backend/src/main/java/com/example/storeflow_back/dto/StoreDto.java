package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.StoreJoinRequest;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDateTime;

public class StoreDto {

    public record StoreRequest(
            @NotBlank(message = "매장명을 입력하세요.") String name,
            String address,
            String phone,
            String businessType
    ) {
    }

    public record JoinStoreRequest(
            @NotBlank(message = "매장 합류 코드를 입력하세요.") String joinCode
    ) {
    }

    public record StoreResponse(
            Long storeId,
            Long ownerId,
            String name,
            String address,
            String phone,
            String businessType,
            String joinCode,
            boolean owner,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static StoreResponse from(Store store, Long memberId) {
            return new StoreResponse(
                    store.getStoreId(),
                    store.getOwner().getMemberId(),
                    store.getName(),
                    store.getAddress(),
                    store.getPhone(),
                    store.getBusinessType(),
                    store.getJoinCode(),
                    store.getOwner().getMemberId().equals(memberId),
                    store.getCreatedAt(),
                    store.getUpdatedAt()
            );
        }
    }

    public record StaffResponse(
            Long memberId,
            String name
    ) {
        public static StaffResponse from(Member member) {
            return new StaffResponse(member.getMemberId(), member.getName());
        }
    }

    public record JoinRequestResponse(
            Long requestId,
            Long storeId,
            String storeName,
            String memberName,
            String status,
            LocalDateTime requestedAt,
            LocalDateTime reviewedAt
    ) {
        public static JoinRequestResponse from(StoreJoinRequest request) {
            return new JoinRequestResponse(
                    request.getRequestId(),
                    request.getStore().getStoreId(),
                    request.getStore().getName(),
                    request.getMember().getName(),
                    request.getStatus().name(),
                    request.getRequestedAt(),
                    request.getReviewedAt()
            );
        }
    }
}
