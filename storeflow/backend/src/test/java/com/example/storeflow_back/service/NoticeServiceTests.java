package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.NoticeDto.NoticeResponse;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Notice;
import com.example.storeflow_back.entity.NoticeRead;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.NoticeReadRepository;
import com.example.storeflow_back.repository.NoticeRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class NoticeServiceTests {

    @Test
    void getNoticesPreservesPinnedThenLatestRepositoryOrdering() {
        NoticeRepository notices = mock(NoticeRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        Member writer = mock(Member.class);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(1L);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(notices.findByStoreStoreIdOrderByPinnedDescCreatedAtDesc(10L)).thenReturn(List.of(
                Notice.builder().store(store).writer(writer).title("Pinned").content("First").pinned(true).build(),
                Notice.builder().store(store).writer(writer).title("Latest").content("Second").pinned(false).build()
        ));

        NoticeService service = new NoticeService(
                notices,
                mock(NoticeReadRepository.class),
                mock(MemberRepository.class),
                stores,
                mock(IssueFileService.class)
        );

        List<NoticeResponse> result = service.getNotices(1L, 10L);

        assertEquals(List.of("Pinned", "Latest"), result.stream().map(NoticeResponse::title).toList());
    }

    @Test
    void markReadReturnsTheOriginalTimestampWhenRepeated() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Notice notice = mock(Notice.class);
        NoticeRead receipt = mock(NoticeRead.class);
        LocalDateTime readAt = LocalDateTime.of(2026, 7, 31, 12, 0);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(notices.findForUpdateByNoticeIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(notice));
        when(reads.findByNoticeNoticeIdAndMemberMemberId(20L, 2L)).thenReturn(Optional.of(receipt));
        when(receipt.getReadAt()).thenReturn(readAt);

        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, mock(IssueFileService.class));

        assertEquals(readAt, service.markRead(2L, 10L, 20L).readAt());
        assertEquals(readAt, service.markRead(2L, 10L, 20L).readAt());
        verify(reads, never()).save(any());
    }

    @Test
    void deletesReadReceiptsBeforeDeletingNotice() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Notice notice = mock(Notice.class);
        when(notices.findForUpdateByNoticeIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(notice));
        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, mock(IssueFileService.class));

        service.deleteNotice(1L, 10L, 20L);

        var order = org.mockito.Mockito.inOrder(stores, notices, reads);
        order.verify(stores).findAccessibleStore(1L, 10L);
        order.verify(notices).findForUpdateByNoticeIdAndStoreStoreId(20L, 10L);
        order.verify(reads).deleteReceiptsByNoticeId(20L);
        order.verify(notices).delete(notice);
    }

    @Test
    void createNoticeMarksItsWriterAsRead() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        MemberRepository members = mock(MemberRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        Member writer = mock(Member.class);
        NoticeRead receipt = mock(NoticeRead.class);
        LocalDateTime readAt = LocalDateTime.of(2026, 7, 31, 12, 0);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(2L);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(writer));
        when(notices.save(any(Notice.class))).thenAnswer(invocation -> {
            Notice saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "noticeId", 20L);
            return saved;
        });
        when(reads.findByNoticeNoticeIdAndMemberMemberId(20L, 2L))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(receipt));
        when(receipt.getReadAt()).thenReturn(readAt);
        when(reads.countCurrentReadersByNoticeId(20L)).thenReturn(1L);
        when(reads.countCurrentMembersByNoticeId(20L)).thenReturn(2L);

        NoticeService service = new NoticeService(notices, reads, members, stores, mock(IssueFileService.class));

        NoticeResponse response = service.createNotice(2L, 10L, new com.example.storeflow_back.dto.NoticeDto.NoticeRequest("Title", "Content", false));

        assertEquals(readAt, response.readAt());
        verify(reads).save(any(NoticeRead.class));
    }

    @Test
    void ownerGetsCurrentMemberCountsWhileStaffOnlyGetsTheirReadState() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        Member writer = mock(Member.class);
        Notice notice = mock(Notice.class);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(1L);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(notices.findByStoreStoreIdOrderByPinnedDescCreatedAtDesc(10L)).thenReturn(List.of(notice));
        when(notice.getNoticeId()).thenReturn(20L);
        when(notice.getStore()).thenReturn(store);
        when(notice.getWriter()).thenReturn(writer);
        when(reads.countCurrentReadersByNoticeId(20L)).thenReturn(2L);
        when(reads.countCurrentMembersByNoticeId(20L)).thenReturn(3L);

        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, mock(IssueFileService.class));

        NoticeResponse ownerResponse = service.getNotices(1L, 10L).getFirst();
        NoticeResponse staffResponse = service.getNotices(2L, 10L).getFirst();

        assertEquals(2L, ownerResponse.readCount());
        assertEquals(3L, ownerResponse.targetCount());
        assertNull(staffResponse.readCount());
        assertNull(staffResponse.targetCount());
    }

    @Test
    void receiptDetailsRejectStaffButHideForeignStores() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(1L);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 99L)).thenThrow(new EntityNotFoundException("not found"));
        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, mock(IssueFileService.class));

        assertThrows(AccessDeniedException.class, () -> service.getReceiptDetails(2L, 10L, 20L));
        assertThrows(EntityNotFoundException.class, () -> service.getReceiptDetails(2L, 99L, 20L));
    }

    @Test
    void uploadingReplacesThePreviousPhotoFileAndDeleteClearsIt(@TempDir Path root) throws Exception {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        Member writer = mock(Member.class);
        Notice notice = Notice.builder().store(store).writer(writer).title("T").content("C").pinned(false).build();
        ReflectionTestUtils.setField(notice, "noticeId", 20L);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(1L);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(notices.findByNoticeIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(notice));
        IssueFileService files = new IssueFileService(root.toString());
        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, files);
        MockMultipartFile png = new MockMultipartFile(
                "photo", "first.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a});

        NoticeResponse afterFirstUpload = service.uploadPhoto(1L, 10L, 20L, png);
        assertEquals(true, afterFirstUpload.hasPhoto());
        String firstStorageKey = notice.getPhotoStorageKey();
        try (var listing = Files.list(root)) {
            assertEquals(1, listing.count());
        }

        MockMultipartFile secondPng = new MockMultipartFile(
                "photo", "second.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a});
        service.uploadPhoto(1L, 10L, 20L, secondPng);
        assertNotEquals(firstStorageKey, notice.getPhotoStorageKey());
        try (var listing = Files.list(root)) {
            assertEquals(1, listing.count());
        }

        service.deletePhoto(1L, 10L, 20L);
        assertEquals(null, notice.getPhotoStorageKey());
        try (var listing = Files.list(root)) {
            assertEquals(0, listing.count());
        }
    }

    @Test
    void downloadingAPhotoThatDoesNotExistIsNotFound() {
        NoticeRepository notices = mock(NoticeRepository.class);
        NoticeReadRepository reads = mock(NoticeReadRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member writer = mock(Member.class);
        Notice notice = Notice.builder().store(store).writer(writer).title("T").content("C").pinned(false).build();
        ReflectionTestUtils.setField(notice, "noticeId", 20L);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(notices.findByNoticeIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(notice));
        NoticeService service = new NoticeService(notices, reads, mock(MemberRepository.class), stores, mock(IssueFileService.class));

        assertThrows(EntityNotFoundException.class, () -> service.downloadPhoto(1L, 10L, 20L));
    }
}
