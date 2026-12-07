package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.NoticeDto.NoticeRequest;
import com.example.storeflow_back.dto.NoticeDto.NoticeReadResponse;
import com.example.storeflow_back.dto.NoticeDto.NoticeReceiptResponse;
import com.example.storeflow_back.dto.NoticeDto.NoticeResponse;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Notice;
import com.example.storeflow_back.entity.NoticeRead;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.NoticeRepository;
import com.example.storeflow_back.repository.NoticeReadRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoticeService {

    private final NoticeRepository noticeRepository;
    private final NoticeReadRepository noticeReadRepository;
    private final MemberRepository memberRepository;
    private final StoreService storeService;
    private final IssueFileService files;
    @Autowired
    private ApplicationEventPublisher domainEvents;

    public List<NoticeResponse> getNotices(Long memberId, Long storeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        return noticeRepository.findByStoreStoreIdOrderByPinnedDescCreatedAtDesc(storeId)
                .stream()
                .map(notice -> toResponse(memberId, store, notice))
                .toList();
    }

    public NoticeResponse getNotice(Long memberId, Long storeId, Long noticeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        return toResponse(memberId, store, findNotice(storeId, noticeId));
    }

    @Transactional
    public NoticeResponse createNotice(Long memberId, Long storeId, NoticeRequest request) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Member writer = memberRepository.findById(memberId)
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));

        Notice notice = Notice.builder()
                .store(store)
                .writer(writer)
                .title(request.title().trim())
                .content(request.content().trim())
                .pinned(request.pinned())
                .build();

        Notice savedNotice = noticeRepository.save(notice);
        recordRead(savedNotice.getNoticeId(), memberId);
        if (domainEvents != null) {
            domainEvents.publishEvent(new DomainNotificationEvent(
                    "NOTICE_CREATED", "새 공지가 등록되었습니다", savedNotice.getTitle(),
                    "notice-created:" + savedNotice.getNoticeId(), memberId, storeId,
                    noticeReadRepository.findCurrentMemberIdsByNoticeId(savedNotice.getNoticeId())
            ));
        }
        return toResponse(memberId, store, savedNotice);
    }

    @Transactional
    public NoticeResponse updateNotice(Long memberId, Long storeId, Long noticeId, NoticeRequest request) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Notice notice = findNotice(storeId, noticeId);
        notice.update(request.title().trim(), request.content().trim(), request.pinned());
        return toResponse(memberId, store, notice);
    }

    @Transactional
    public void deleteNotice(Long memberId, Long storeId, Long noticeId) {
        storeService.findAccessibleStore(memberId, storeId);
        Notice notice = findNoticeForUpdate(storeId, noticeId);
        String storageKey = notice.getPhotoStorageKey();
        noticeReadRepository.deleteReceiptsByNoticeId(noticeId);
        noticeRepository.delete(notice);
        if (storageKey != null) files.deleteAfterCommit(storageKey);
    }

    @Transactional
    public NoticeResponse uploadPhoto(Long memberId, Long storeId, Long noticeId, MultipartFile photo) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Notice notice = findNotice(storeId, noticeId);
        String previousStorageKey = notice.getPhotoStorageKey();
        IssueFileService.StoredFile stored = files.save(List.of(photo)).get(0);
        notice.setPhoto(stored.storageKey(), stored.originalName(), stored.contentType(), stored.size());
        noticeRepository.saveAndFlush(notice);
        if (previousStorageKey != null) files.deleteAfterCommit(previousStorageKey);
        return toResponse(memberId, store, notice);
    }

    public PhotoDownload downloadPhoto(Long memberId, Long storeId, Long noticeId) {
        storeService.findAccessibleStore(memberId, storeId);
        Notice notice = findNotice(storeId, noticeId);
        if (notice.getPhotoStorageKey() == null) {
            throw new EntityNotFoundException("공지에 등록된 사진이 없습니다.");
        }
        return new PhotoDownload(files.load(notice.getPhotoStorageKey()), notice.getPhotoContentType());
    }

    @Transactional
    public NoticeResponse deletePhoto(Long memberId, Long storeId, Long noticeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Notice notice = findNotice(storeId, noticeId);
        String storageKey = notice.getPhotoStorageKey();
        notice.clearPhoto();
        noticeRepository.saveAndFlush(notice);
        if (storageKey != null) files.deleteAfterCommit(storageKey);
        return toResponse(memberId, store, notice);
    }

    public record PhotoDownload(Resource resource, String contentType) {
    }

    @Transactional
    public NoticeReadResponse markRead(Long memberId, Long storeId, Long noticeId) {
        storeService.findAccessibleStore(memberId, storeId);
        findNoticeForUpdate(storeId, noticeId);
        return recordRead(noticeId, memberId);
    }

    private Notice findNoticeForUpdate(Long storeId, Long noticeId) {
        return noticeRepository.findForUpdateByNoticeIdAndStoreStoreId(noticeId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("공지를 찾을 수 없습니다."));
    }

    public List<NoticeReceiptResponse> getReceiptDetails(Long memberId, Long storeId, Long noticeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("Only the store owner can view receipt details.");
        }

        findNotice(storeId, noticeId);
        return noticeReadRepository.findCurrentReceiptsByNoticeId(noticeId)
                .stream()
                .map(receipt -> new NoticeReceiptResponse(
                        receipt.getMember().getMemberId(),
                        receipt.getMember().getName(),
                        receipt.getReadAt()
                ))
                .toList();
    }

    private NoticeResponse toResponse(Long memberId, Store store, Notice notice) {
        LocalDateTime readAt = noticeReadRepository.findByNoticeNoticeIdAndMemberMemberId(notice.getNoticeId(), memberId)
                .map(NoticeRead::getReadAt)
                .orElse(null);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            return NoticeResponse.from(notice, readAt, null, null);
        }
        return NoticeResponse.from(
                notice,
                readAt,
                noticeReadRepository.countCurrentReadersByNoticeId(notice.getNoticeId()),
                noticeReadRepository.countCurrentMembersByNoticeId(notice.getNoticeId())
        );
    }

    private NoticeReadResponse recordRead(Long noticeId, Long memberId) {
        if (noticeReadRepository.findByNoticeNoticeIdAndMemberMemberId(noticeId, memberId).isEmpty()) {
            try {
                noticeReadRepository.save(NoticeRead.builder()
                        .notice(noticeRepository.getReferenceById(noticeId))
                        .member(memberRepository.getReferenceById(memberId))
                        .readAt(LocalDateTime.now())
                        .build());
            } catch (DataIntegrityViolationException raceLost) {
            }
        }
        LocalDateTime readAt = noticeReadRepository.findByNoticeNoticeIdAndMemberMemberId(noticeId, memberId)
                .map(NoticeRead::getReadAt)
                .orElseThrow(() -> new IllegalStateException("Notice read receipt was not recorded."));
        return new NoticeReadResponse(noticeId, readAt);
    }

    private Notice findNotice(Long storeId, Long noticeId) {
        return noticeRepository.findByNoticeIdAndStoreStoreId(noticeId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("공지를 찾을 수 없습니다."));
    }
}

