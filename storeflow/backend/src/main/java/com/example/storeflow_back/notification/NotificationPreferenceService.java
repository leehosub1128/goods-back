package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.NotificationPreference;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import com.example.storeflow_back.service.StoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationPreferenceService {

    private static final List<String> TYPES = List.of(
            "ISSUE_CREATED",
            "ISSUE_ASSIGNED", "ISSUE_COMMENTED", "ISSUE_STATUS_CHANGED", "ISSUE_URGENT_SET",
            "NOTICE_CREATED", "WORKFORCE_REQUESTED", "WORKFORCE_DECIDED",
            "SUBSTITUTE_REQUESTED", "SUBSTITUTE_ASSIGNED",
            "CHECKLIST_ASSIGNED", "INVENTORY_LOW_STOCK"
    );

    private final NotificationPreferenceRepository repository;
    private final StoreService storeService;
    private final MemberRepository memberRepository;

    public static boolean defaultEnabled(String type) {
        return !"INVENTORY_LOW_STOCK".equals(type);
    }

    public List<NotificationPreferenceResponse> list(Long memberId, Long storeId) {
        storeService.findAccessibleStore(memberId, storeId);
        Map<String, NotificationPreference> existing = repository
                .findByStoreStoreIdAndMemberMemberId(storeId, memberId)
                .stream()
                .collect(Collectors.toMap(NotificationPreference::getType, Function.identity()));
        return TYPES.stream()
                .map(type -> {
                    NotificationPreference preference = existing.get(type);
                    return preference != null
                            ? new NotificationPreferenceResponse(type, preference.isEnabled(), preference.getThresholdPercent())
                            : new NotificationPreferenceResponse(type, defaultEnabled(type), null);
                })
                .toList();
    }

    @Transactional
    public NotificationPreferenceResponse update(Long memberId, Long storeId, String type, NotificationPreferenceRequest request) {
        if (!TYPES.contains(type)) {
            throw new IllegalArgumentException("지원하지 않는 알림 종류입니다.");
        }
        Store store = storeService.findAccessibleStore(memberId, storeId);
        NotificationPreference preference = repository
                .findByStoreStoreIdAndMemberMemberIdAndType(storeId, memberId, type)
                .orElseGet(() -> repository.save(NotificationPreference.builder()
                        .store(store)
                        .member(memberRepository.getReferenceById(memberId))
                        .type(type)
                        .enabled(request.enabled())
                        .thresholdPercent(request.thresholdPercent())
                        .build()));
        preference.update(request.enabled(), request.thresholdPercent());
        return new NotificationPreferenceResponse(type, preference.isEnabled(), preference.getThresholdPercent());
    }
}
