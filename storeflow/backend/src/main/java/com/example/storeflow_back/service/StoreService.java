package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.StoreDto.JoinStoreRequest;
import com.example.storeflow_back.dto.StoreDto.JoinRequestResponse;
import com.example.storeflow_back.dto.StoreDto.StaffResponse;
import com.example.storeflow_back.dto.StoreDto.StoreRequest;
import com.example.storeflow_back.dto.StoreDto.StoreResponse;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.StoreMember;
import com.example.storeflow_back.entity.StoreJoinRequest;
import com.example.storeflow_back.entity.StoreJoinRequestStatus;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.StoreMemberRepository;
import com.example.storeflow_back.repository.StoreJoinRequestRepository;
import com.example.storeflow_back.repository.StoreRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StoreService {

    private static final String JOIN_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final StoreRepository storeRepository;
    private final StoreMemberRepository storeMemberRepository;
    private final StoreJoinRequestRepository storeJoinRequestRepository;
    private final MemberRepository memberRepository;
    private final ApplicationEventPublisher domainEvents;

    public List<StoreResponse> getStores(Long memberId) {
        Map<Long, Store> stores = new LinkedHashMap<>();

        storeRepository.findByOwnerMemberIdAndDeletedFalseOrderByCreatedAtDesc(memberId)
                .forEach(store -> stores.put(store.getStoreId(), store));

        storeMemberRepository.findByMemberMemberIdAndStoreDeletedFalseOrderByJoinedAtDesc(memberId)
                .forEach(storeMember -> stores.putIfAbsent(
                        storeMember.getStore().getStoreId(),
                        storeMember.getStore()
                ));

        return stores.values()
                .stream()
                .map(store -> StoreResponse.from(store, memberId))
                .toList();
    }

    public StoreResponse getStore(Long memberId, Long storeId) {
        return StoreResponse.from(findAccessibleStore(memberId, storeId), memberId);
    }

    public List<StaffResponse> getStaff(Long memberId, Long storeId) {
        Store store = findAccessibleStore(memberId, storeId);
        return storeMemberRepository
                .findByStoreStoreIdAndMemberRoleAndMemberDeletedFalseOrderByMemberName(store.getStoreId(), MemberRole.STAFF)
                .stream()
                .map(storeMember -> StaffResponse.from(storeMember.getMember()))
                .toList();
    }

    @Transactional
    public StoreResponse createStore(Long memberId, StoreRequest request) {
        Member owner = findActiveMember(memberId);
        if (owner.getRole() != MemberRole.OWNER) {
            throw new AccessDeniedException("사장 계정만 매장을 등록할 수 있습니다.");
        }

        Store store = Store.builder()
                .owner(owner)
                .name(request.name().trim())
                .address(normalize(request.address()))
                .phone(normalize(request.phone()))
                .businessType(normalize(request.businessType()))
                .joinCode(generateJoinCode())
                .build();

        return StoreResponse.from(storeRepository.save(store), memberId);
    }

    @Transactional
    public JoinRequestResponse joinStore(Long memberId, JoinStoreRequest request) {
        Member member = memberRepository.lockById(memberId)
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));
        if (member.isDeleted()) {
            throw new EntityNotFoundException("회원 정보를 찾을 수 없습니다.");
        }
        if (member.getRole() != MemberRole.STAFF) {
            throw new AccessDeniedException("알바 계정만 매장에 합류할 수 있습니다.");
        }

        Store store = storeRepository.findByJoinCodeAndDeletedFalse(request.joinCode().trim().toUpperCase())
                .orElseThrow(() -> new EntityNotFoundException("매장 합류 코드가 올바르지 않습니다."));

        if (store.getOwner().getMemberId().equals(memberId)) {
            throw new IllegalArgumentException("내가 등록한 매장에는 합류할 수 없습니다.");
        }

        if (storeMemberRepository.existsByStoreStoreIdAndMemberMemberId(store.getStoreId(), memberId)) {
            throw new IllegalArgumentException("이미 합류한 매장입니다.");
        }

        var existingRequest = storeJoinRequestRepository.findByStoreStoreIdAndMemberMemberId(store.getStoreId(), memberId);
        if (existingRequest.isPresent() && existingRequest.get().getStatus() == StoreJoinRequestStatus.PENDING) {
            return JoinRequestResponse.from(existingRequest.get());
        }
        StoreJoinRequest joinRequest = existingRequest
                .map(existing -> {
                    existing.resubmit();
                    return existing;
                })
                .orElseGet(() -> storeJoinRequestRepository.save(StoreJoinRequest.builder().store(store).member(member).build()));
        publishMembershipEvent("STORE_JOIN_REQUESTED", "새 매장 합류 요청", member.getName() + "님이 합류를 요청했습니다.",
                "store-join-requested:" + joinRequest.getRequestId() + ":" + java.util.UUID.randomUUID(),
                memberId, store.getStoreId(), List.of(store.getOwner().getMemberId()));
        return JoinRequestResponse.from(joinRequest);
    }

    public List<JoinRequestResponse> getMyJoinRequests(Long memberId) {
        findActiveMember(memberId);
        return storeJoinRequestRepository.findByMemberMemberIdAndStatusInAndStoreDeletedFalseOrderByUpdatedAtDesc(
                        memberId, List.of(StoreJoinRequestStatus.PENDING, StoreJoinRequestStatus.REJECTED))
                .stream().map(JoinRequestResponse::from).toList();
    }

    public List<JoinRequestResponse> getPendingJoinRequests(Long ownerId, Long storeId) {
        findOwnerStore(ownerId, storeId);
        return storeJoinRequestRepository
                .findByStoreStoreIdAndStatusOrderByRequestedAtAsc(storeId, StoreJoinRequestStatus.PENDING)
                .stream().map(JoinRequestResponse::from).toList();
    }

    @Transactional
    public void approveJoinRequest(Long ownerId, Long storeId, Long requestId) {
        Store store = findOwnerStore(ownerId, storeId);
        StoreJoinRequest request = storeJoinRequestRepository.lockByRequestIdAndStoreId(requestId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("합류 요청을 찾을 수 없습니다."));
        if (request.getStatus() != StoreJoinRequestStatus.PENDING) {
            throw new IllegalArgumentException("이미 처리된 합류 요청입니다.");
        }
        Member staff = request.getMember();
        if (staff.isDeleted() || staff.getRole() != MemberRole.STAFF) {
            throw new EntityNotFoundException("합류 요청 회원을 찾을 수 없습니다.");
        }
        if (storeMemberRepository.existsByStoreStoreIdAndMemberMemberId(storeId, staff.getMemberId())) {
            throw new IllegalArgumentException("이미 합류한 직원입니다.");
        }
        storeMemberRepository.save(StoreMember.builder().store(store).member(staff).build());
        request.approve();
        publishMembershipEvent("STORE_JOIN_APPROVED", "매장 합류 승인", store.getName() + " 매장에 합류했습니다.",
                "store-join-approved:" + requestId, ownerId, storeId, List.of(ownerId, staff.getMemberId()));
    }

    @Transactional
    public void rejectJoinRequest(Long ownerId, Long storeId, Long requestId) {
        findOwnerStore(ownerId, storeId);
        StoreJoinRequest request = storeJoinRequestRepository.lockByRequestIdAndStoreId(requestId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("합류 요청을 찾을 수 없습니다."));
        if (request.getStatus() != StoreJoinRequestStatus.PENDING) {
            throw new IllegalArgumentException("이미 처리된 합류 요청입니다.");
        }
        request.reject();
        publishMembershipEvent("STORE_JOIN_REJECTED", "매장 합류 거부", storeName(request) + " 매장의 합류 요청이 거부되었습니다.",
                "store-join-rejected:" + requestId + ":" + java.util.UUID.randomUUID(), ownerId, null,
                List.of(ownerId, request.getMember().getMemberId()));
    }

    @Transactional
    public StoreResponse updateStore(Long memberId, Long storeId, StoreRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        store.update(
                request.name().trim(),
                normalize(request.address()),
                normalize(request.phone()),
                normalize(request.businessType())
        );
        return StoreResponse.from(store, memberId);
    }

    @Transactional
    public void deleteStore(Long memberId, Long storeId) {
        findOwnerStore(memberId, storeId).delete();
    }

    public Store findAccessibleStore(Long memberId, Long storeId) {
        findActiveMember(memberId);
        Store store = storeRepository.findByStoreIdAndDeletedFalse(storeId)
                .orElseThrow(() -> new EntityNotFoundException("매장을 찾을 수 없습니다."));

        if (store.getOwner().getMemberId().equals(memberId)
                || storeMemberRepository.existsByStoreStoreIdAndMemberMemberId(storeId, memberId)) {
            return store;
        }

        throw new EntityNotFoundException("접근할 수 없는 매장입니다.");
    }

    @Transactional
    public StoreResponse rotateJoinCode(Long memberId, Long storeId) {
        Store store = findOwnerStore(memberId, storeId);
        store.rotateJoinCode(generateJoinCode());
        return StoreResponse.from(store, memberId);
    }

    @Transactional
    public void removeStaff(Long ownerId, Long storeId, Long staffId) {
        Store store = findOwnerStore(ownerId, storeId);
        if (ownerId.equals(staffId)) throw new IllegalArgumentException("사장은 직원 퇴사 처리 대상이 아닙니다.");
        memberRepository.lockById(staffId);
        if (storeMemberRepository.deleteByStoreStoreIdAndMemberMemberId(storeId, staffId) == 0) {
            throw new EntityNotFoundException("매장 직원을 찾을 수 없습니다.");
        }
        // Old invitation codes must not let a removed employee rejoin immediately.
        store.rotateJoinCode(generateJoinCode());
        publishMembershipEvent("STORE_ACCESS_REVOKED", "매장 접근 해제", store.getName() + " 매장 접근이 해제되었습니다.",
                "store-access-revoked:" + storeId + ":" + staffId + ":" + java.util.UUID.randomUUID(),
                ownerId, null, List.of(staffId));
    }

    @Transactional
    public void leaveStore(Long memberId, Long storeId) {
        Store store = findAccessibleStore(memberId, storeId);
        if (store.getOwner().getMemberId().equals(memberId)) throw new IllegalArgumentException("사장은 매장에서 탈퇴할 수 없습니다.");
        memberRepository.lockById(memberId);
        storeMemberRepository.deleteByStoreStoreIdAndMemberMemberId(storeId, memberId);
        publishMembershipEvent("STORE_MEMBER_LEFT", "직원 매장 탈퇴", store.getName() + " 매장에서 탈퇴했습니다.",
                "store-member-left:" + storeId + ":" + memberId + ":" + java.util.UUID.randomUUID(), memberId,
                storeId, List.of(memberId, store.getOwner().getMemberId()));
        publishMembershipEvent("STORE_ACCESS_REVOKED", "매장 접근 해제", store.getName() + " 매장 접근이 해제되었습니다.",
                "store-access-left:" + storeId + ":" + memberId + ":" + java.util.UUID.randomUUID(), memberId,
                null, List.of(memberId));
    }

    public Store findOwnerStore(Long memberId, Long storeId) {
        findActiveMember(memberId);
        return storeRepository.findByStoreIdAndOwnerMemberIdAndDeletedFalse(storeId, memberId)
                .orElseThrow(() -> new EntityNotFoundException("사장 권한이 필요한 매장입니다."));
    }

    private Member findActiveMember(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));

        if (member.isDeleted()) {
            throw new EntityNotFoundException("회원 정보를 찾을 수 없습니다.");
        }

        return member;
    }

    private String generateJoinCode() {
        String code;
        do {
            StringBuilder builder = new StringBuilder();
            for (int i = 0; i < 6; i++) {
                builder.append(JOIN_CODE_CHARS.charAt(RANDOM.nextInt(JOIN_CODE_CHARS.length())));
            }
            code = builder.toString();
        } while (storeRepository.existsByJoinCode(code));

        return code;
    }

    private String normalize(String value) {
        return value == null ? null : value.trim();
    }

    private void publishMembershipEvent(String type, String title, String body, String eventKey,
                                        Long actorId, Long storeId, List<Long> recipients) {
        domainEvents.publishEvent(new DomainNotificationEvent(type, title, body, eventKey, actorId, storeId, recipients));
    }

    private String storeName(StoreJoinRequest request) {
        return request.getStore().getName();
    }
}
