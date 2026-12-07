package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.AttendanceType;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public class AttendanceDto {

    public record AttendanceRequest(
            @NotNull AttendanceType type,
            LocalDateTime recordedAt,
            String memo,
            Double latitude, Double longitude, Double accuracy
    ) {
        public AttendanceRequest(AttendanceType type, LocalDateTime recordedAt, String memo) {
            this(type, recordedAt, memo, null, null, null);
        }
    }

    public record AttendanceResponse(
            Long attendanceId,
            Long storeId,
            Long memberId,
            AttendanceType type,
            LocalDateTime recordedAt,
            String memo,
            LocalDateTime createdAt
    ) {
        public static AttendanceResponse from(Attendance attendance) {
            return new AttendanceResponse(
                    attendance.getAttendanceId(),
                    attendance.getStore().getStoreId(),
                    attendance.getMember().getMemberId(),
                    attendance.getType(),
                    attendance.getRecordedAt(),
                    attendance.getMemo(),
                    attendance.getCreatedAt()
            );
        }
    }
}
