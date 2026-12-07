package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.InventoryDto.*;
import com.example.storeflow_back.dto.WorkforceDto.*;
import com.example.storeflow_back.dto.StoreDto.JoinStoreRequest;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import com.example.storeflow_back.notification.NotificationPreferenceRequest;
import com.example.storeflow_back.notification.NotificationPreferenceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:operational;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1")
class OperationalWorkflowTests {
    @Autowired InventoryService inventory;
    @Autowired InventoryItemRepository items;
    @Autowired InventoryReceiptRepository receipts;
    @Autowired MemberRepository members;
    @Autowired StoreRepository stores;
    @Autowired StoreMemberRepository memberships;
    @Autowired StoreJoinRequestRepository storeJoinRequests;
    @Autowired StoreService storeService;
    @Autowired NotificationPreferenceService notificationPreferences;
    @Autowired WorkforceService workforce;
    @Autowired AttendanceService attendance;
    @Autowired AttendanceRepository attendanceRecords;
    Member owner;
    Member staff;
    Store store;

    @BeforeEach void setup() {
        owner = member(MemberRole.OWNER);
        staff = member(MemberRole.STAFF);
        store = stores.save(Store.builder().owner(owner).name("Test store").joinCode(UUID.randomUUID().toString().substring(0, 8).toUpperCase()).build());
        memberships.save(StoreMember.builder().store(store).member(staff).build());
        attendance.setLocation(owner.getMemberId(), store.getStoreId(), 37.5, 127.0);
    }

    private Member member(MemberRole role) {
        String key = UUID.randomUUID().toString();
        return members.save(Member.builder().loginId(key).email(key + "@example.test").password("test-hash").name("Test").role(role).build());
    }

    private ApplyReceiptRequest receipt(String id, ReceiptLine... lines) { return new ApplyReceiptRequest(id, List.of(lines)); }
    private ReceiptLine line(String name, int quantity) { return new ReceiptLine(name, quantity, LocalDate.of(2026, 10, 1), null); }

    @Test void codeJoinRequiresOwnerApprovalAndRejectedStaffCanRequestAgain() {
        Member applicant = member(MemberRole.STAFF);

        var pending = storeService.joinStore(applicant.getMemberId(), new JoinStoreRequest(store.getJoinCode()));
        assertThat(pending.status()).isEqualTo("PENDING");
        assertThat(memberships.existsByStoreStoreIdAndMemberMemberId(store.getStoreId(), applicant.getMemberId())).isFalse();
        assertThatThrownBy(() -> storeService.findAccessibleStore(applicant.getMemberId(), store.getStoreId()))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);

        storeService.rejectJoinRequest(owner.getMemberId(), store.getStoreId(), pending.requestId());
        assertThat(storeService.getMyJoinRequests(applicant.getMemberId()).getFirst().status()).isEqualTo("REJECTED");

        var retry = storeService.joinStore(applicant.getMemberId(), new JoinStoreRequest(store.getJoinCode()));
        assertThat(retry.requestId()).isEqualTo(pending.requestId());
        assertThat(retry.status()).isEqualTo("PENDING");
        storeService.approveJoinRequest(owner.getMemberId(), store.getStoreId(), retry.requestId());
        assertThat(memberships.existsByStoreStoreIdAndMemberMemberId(store.getStoreId(), applicant.getMemberId())).isTrue();
        assertThat(storeService.getMyJoinRequests(applicant.getMemberId())).isEmpty();

        storeService.leaveStore(applicant.getMemberId(), store.getStoreId());
        var rejoin = storeService.joinStore(applicant.getMemberId(), new JoinStoreRequest(store.getJoinCode()));
        assertThat(rejoin.status()).isEqualTo("PENDING");
        assertThat(memberships.existsByStoreStoreIdAndMemberMemberId(store.getStoreId(), applicant.getMemberId())).isFalse();
    }

    @Test void retryCommitsStockAndHistoryOnlyOnce() {
        var request = receipt("retry", line("Milk", 4));
        inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), request);
        var replay = inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), request);
        assertThat(replay).hasSize(1);
        assertThat(replay.getFirst().currentQuantity()).isEqualTo(4);
        assertThat(inventory.getHistory(owner.getMemberId(), store.getStoreId(), replay.getFirst().inventoryItemId())).hasSize(1);
        assertThatThrownBy(() -> inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), receipt("retry", line("Milk", 6))))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test void partialFailureRollsBackEveryLineAndReceiptMarker() {
        items.save(InventoryItem.builder().store(store).name("Full").currentQuantity(Integer.MAX_VALUE).targetQuantity(10).reorderPoint(1).build());
        assertThatThrownBy(() -> inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), receipt("rollback", line("New", 2), line("Full", 1))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(items.findByStoreStoreIdOrderByNameAsc(store.getStoreId())).hasSize(1);
        assertThat(receipts.findByStoreIdAndRequestId(store.getStoreId(), "rollback")).isEmpty();
    }

    @Test void concurrentRetriesDoNotDoubleStock() throws Exception {
        var request = receipt("concurrent", line("Cups", 5));
        try (var executor = Executors.newFixedThreadPool(2)) {
            var tasks = List.<Callable<Void>>of(
                    () -> { inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), request); return null; },
                    () -> { inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), request); return null; });
            for (var result : executor.invokeAll(tasks)) result.get(20, TimeUnit.SECONDS);
        }
        assertThat(inventory.getInventoryItems(owner.getMemberId(), store.getStoreId()).getFirst().currentQuantity()).isEqualTo(5);
    }

    @Test void importsKeepExistingTargetsAndEarlierExpiry() {
        items.save(InventoryItem.builder().store(store).name("Milk").currentQuantity(2).targetQuantity(8).reorderPoint(2)
                .expirationDate(LocalDate.of(2026, 10, 2)).build());
        var response = inventory.applyReceipt(owner.getMemberId(), store.getStoreId(), receipt("expiry",
                new ReceiptLine("Milk", 10, null, LocalDate.of(2026, 10, 9)))).getFirst();
        assertThat(response.targetQuantity()).isEqualTo(8);
        assertThat(response.expirationDate()).isEqualTo(LocalDate.of(2026, 10, 2));
    }

    @Test void receiptParserPrefersQuantityUnitsOverNumbersInsideProductNames() {
        var parsed = inventory.parseReceiptText(owner.getMemberId(), store.getStoreId(),
                new ParseReceiptTextRequest("우유 1000ml 6개 2026-10-08\n원두 2"));
        assertThat(parsed.candidates()).hasSize(2);
        assertThat(parsed.candidates().getFirst().quantity()).isEqualTo(6);
        assertThat(parsed.candidates().getFirst().name()).isEqualTo("우유 1000ml");
        assertThat(parsed.candidates().get(1).quantity()).isEqualTo(2);
    }

    @Test void removalRevokesAccessAndRotatesInvitationWithoutDeletingAttendance() {
        Member remainingStaff = member(MemberRole.STAFF);
        memberships.save(StoreMember.builder().store(store).member(remainingStaff).build());
        Member secondOwner = member(MemberRole.OWNER);
        Store secondStore = stores.save(Store.builder().owner(secondOwner).name("Second store")
                .joinCode(UUID.randomUUID().toString().substring(0, 8).toUpperCase()).build());
        attendance.createAttendance(staff.getMemberId(), store.getStoreId(), new com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest(
                AttendanceType.CLOCK_IN, null, null, 37.5, 127.0, 10.0));
        String kickedStoreCode = store.getJoinCode();
        String unrelatedStoreCode = secondStore.getJoinCode();
        storeService.removeStaff(owner.getMemberId(), store.getStoreId(), staff.getMemberId());
        assertThatThrownBy(() -> storeService.findAccessibleStore(staff.getMemberId(), store.getStoreId()))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
        String rotatedCode = stores.findById(store.getStoreId()).orElseThrow().getJoinCode();
        assertThat(rotatedCode).isNotEqualTo(kickedStoreCode);
        assertThat(stores.findById(secondStore.getStoreId()).orElseThrow().getJoinCode()).isEqualTo(unrelatedStoreCode);
        assertThat(storeService.findAccessibleStore(remainingStaff.getMemberId(), store.getStoreId()).getStoreId())
                .isEqualTo(store.getStoreId());
        assertThat(storeService.getStaff(owner.getMemberId(), store.getStoreId()))
                .extracting(com.example.storeflow_back.dto.StoreDto.StaffResponse::memberId)
                .containsExactly(remainingStaff.getMemberId());
        assertThatThrownBy(() -> storeService.joinStore(staff.getMemberId(), new JoinStoreRequest(kickedStoreCode)))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
        assertThat(storeService.joinStore(staff.getMemberId(), new JoinStoreRequest(rotatedCode)).status()).isEqualTo("PENDING");
        assertThat(attendance.getAttendances(owner.getMemberId(), store.getStoreId())).hasSize(1);
        assertThatThrownBy(() -> inventory.applyReceipt(staff.getMemberId(), store.getStoreId(), receipt("denied", line("Milk", 1))))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
    }

    @Test void storeNotificationPreferencesRemainIndependentForEachStaffMember() {
        Member otherStaff = member(MemberRole.STAFF);
        memberships.save(StoreMember.builder().store(store).member(otherStaff).build());

        notificationPreferences.update(staff.getMemberId(), store.getStoreId(), "NOTICE_CREATED",
                new NotificationPreferenceRequest(false, null));
        notificationPreferences.update(otherStaff.getMemberId(), store.getStoreId(), "NOTICE_CREATED",
                new NotificationPreferenceRequest(true, null));

        assertThat(notificationPreferences.list(staff.getMemberId(), store.getStoreId()))
                .filteredOn(p -> p.type().equals("NOTICE_CREATED"))
                .singleElement().satisfies(p -> assertThat(p.enabled()).isFalse());
        assertThat(notificationPreferences.list(otherStaff.getMemberId(), store.getStoreId()))
                .filteredOn(p -> p.type().equals("NOTICE_CREATED"))
                .singleElement().satisfies(p -> assertThat(p.enabled()).isTrue());
    }

    @Test void substituteCannotOverlapAnotherShift() {
        Member other = member(MemberRole.STAFF);
        memberships.save(StoreMember.builder().store(store).member(other).build());
        LocalDate date = LocalDate.now().plusDays(10);
        var original = workforce.createShift(owner.getMemberId(), store.getStoreId(), new ShiftCreateCommand(staff.getMemberId(), date, LocalTime.of(9, 0), LocalTime.of(12, 0)));
        workforce.createShift(owner.getMemberId(), store.getStoreId(), new ShiftCreateCommand(other.getMemberId(), date, LocalTime.of(10, 0), LocalTime.of(13, 0)));
        var requested = workforce.requestSubstitute(staff.getMemberId(), store.getStoreId(), original.shiftId(), new SubstituteRequestCommand(true, null, original.version()));
        assertThatThrownBy(() -> workforce.claimSubstitute(other.getMemberId(), store.getStoreId(), original.shiftId(), new SubstituteClaimCommand(requested.version())))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("겹치는");
    }

    @Test void optionalBreakAndSecondShiftCanBeApprovedThenLocked() {
        LocalDate date = LocalDate.now(ZoneId.of("Asia/Seoul"));
        for (int hour : new int[]{9, 12, 14, 18}) {
            attendanceRecords.save(Attendance.builder().store(store).member(staff)
                    .type(hour == 9 || hour == 14 ? AttendanceType.CLOCK_IN : AttendanceType.CLOCK_OUT)
                    .recordedAt(date.atTime(hour, 0)).build());
        }
        workforce.setHourlyWage(owner.getMemberId(), store.getStoreId(), staff.getMemberId(), new HourlyWageCommand(10000L));
        var approved = workforce.approveDay(owner.getMemberId(), store.getStoreId(), staff.getMemberId(), date);
        assertThat(approved.approvedMinutes()).isEqualTo(420);
        assertThatThrownBy(() -> attendance.createAttendance(staff.getMemberId(), store.getStoreId(), new com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest(
                AttendanceType.CLOCK_IN, null, null, 37.5, 127.0, 10.0))).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("승인된");
    }
}
