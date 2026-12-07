package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.AttendanceApproval;
import com.example.storeflow_back.entity.Shift;
import com.example.storeflow_back.entity.ShiftAttendanceStatus;
import com.example.storeflow_back.entity.ShiftStatus;
import com.example.storeflow_back.entity.WorkforceProfile;
import com.example.storeflow_back.entity.WorkforceRequest;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.entity.WorkforceRequestType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.List;

public class WorkforceDto {

    public record HourlyWageCommand(@Positive long hourlyWage) {
    }

    public record StaffRequestCommand(
            @NotNull WorkforceRequestType type,
            @NotNull LocalDate requestedDate,
            @NotBlank String details
    ) {
    }

    public record RequestDecision(@NotNull WorkforceRequestStatus status) {
    }

    public record WorkforceProfileResponse(Long storeId, Long memberId, long hourlyWage) {
        public static WorkforceProfileResponse from(WorkforceProfile profile) {
            return new WorkforceProfileResponse(
                    profile.getStore().getStoreId(),
                    profile.getMember().getMemberId(),
                    profile.getHourlyWage()
            );
        }
    }

    public record WorkforceRequestResponse(
            Long requestId,
            Long storeId,
            Long memberId,
            WorkforceRequestType type,
            LocalDate requestedDate,
            String details,
            WorkforceRequestStatus status,
            Long decidedBy,
            LocalDateTime decidedAt,
            LocalDateTime createdAt
    ) {
        public static WorkforceRequestResponse from(WorkforceRequest request) {
            return new WorkforceRequestResponse(
                    request.getRequestId(),
                    request.getStore().getStoreId(),
                    request.getMember().getMemberId(),
                    request.getType(),
                    request.getRequestedDate(),
                    request.getDetails(),
                    request.getStatus(),
                    request.getDecidedBy() == null ? null : request.getDecidedBy().getMemberId(),
                    request.getDecidedAt(),
                    request.getCreatedAt()
            );
        }
    }

    public record ApprovalResponse(
            Long approvalId,
            Long memberId,
            LocalDate workDate,
            int approvedMinutes,
            long wageSnapshot
    ) {
        public static ApprovalResponse from(AttendanceApproval approval) {
            return new ApprovalResponse(
                    approval.getApprovalId(),
                    approval.getMember().getMemberId(),
                    approval.getWorkDate(),
                    approval.getApprovedMinutes(),
                    approval.getWageSnapshot()
            );
        }
    }

    public record MonthlyPayrollResponse(
            YearMonth month,
            int approvedMinutes,
            long estimatedPreTaxKrw,
            List<ApprovalResponse> approvals
    ) {
    }

    public record ShiftCreateCommand(
            @NotNull Long memberId,
            @NotNull LocalDate workDate,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime
    ) {
    }

    public record SubstituteRequestCommand(
            @NotNull Boolean requested,
            @Size(max = 200) String note,
            @NotNull @PositiveOrZero Long version
    ) {
    }

    public record SubstituteAssignCommand(
            Long substituteMemberId,
            @NotNull @PositiveOrZero Long version
    ) {
    }

    public record SubstituteClaimCommand(@NotNull @PositiveOrZero Long version) {
    }

    public record ShiftResponse(
            Long shiftId,
            Long storeId,
            Long memberId,
            String memberName,
            LocalDate workDate,
            LocalTime startTime,
            LocalTime endTime,
            ShiftStatus status,
            Long substituteMemberId,
            String substituteMemberName,
            String substituteNote,
            Long version,
            ShiftAttendanceStatus attendanceStatus
    ) {
        public static ShiftResponse from(Shift shift) {
            return from(shift, null);
        }

        public static ShiftResponse from(Shift shift, ShiftAttendanceStatus attendanceStatus) {
            return new ShiftResponse(
                    shift.getShiftId(),
                    shift.getStore().getStoreId(),
                    shift.getMember().getMemberId(),
                    shift.getMember().getName(),
                    shift.getWorkDate(),
                    shift.getStartTime(),
                    shift.getEndTime(),
                    shift.getStatus(),
                    shift.getSubstituteMember() == null ? null : shift.getSubstituteMember().getMemberId(),
                    shift.getSubstituteMember() == null ? null : shift.getSubstituteMember().getName(),
                    shift.getSubstituteNote(),
                    shift.getVersion(),
                    attendanceStatus
            );
        }
    }
}
