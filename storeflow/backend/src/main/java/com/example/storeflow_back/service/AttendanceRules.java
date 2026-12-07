package com.example.storeflow_back.service;

import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.AttendanceType;
import java.time.Duration;
import java.util.List;

final class AttendanceRules {
    private AttendanceRules() {}

    static void validateNext(List<AttendanceType> types, AttendanceType next) {
        AttendanceType last = types.isEmpty() ? null : types.getLast();
        boolean allowed = last == null || last == AttendanceType.CLOCK_OUT
                ? next == AttendanceType.CLOCK_IN
                : last == AttendanceType.BREAK_START ? next == AttendanceType.BREAK_END
                : next == AttendanceType.BREAK_START || next == AttendanceType.CLOCK_OUT;
        if (!allowed) throw new IllegalArgumentException("근태 기록 순서가 올바르지 않습니다.");
    }

    static int completedMinutes(List<Attendance> records) {
        if (records.isEmpty() || records.getLast().getType() != AttendanceType.CLOCK_OUT) {
            throw new IllegalArgumentException("완료된 근태 기록만 승인할 수 있습니다.");
        }
        var types = new java.util.ArrayList<AttendanceType>();
        long seconds = 0;
        for (int index = 0; index < records.size(); index++) {
            Attendance current = records.get(index);
            validateNext(types, current.getType());
            if (index > 0) {
                Attendance previous = records.get(index - 1);
                if (!previous.getRecordedAt().isBefore(current.getRecordedAt())) {
                    throw new IllegalArgumentException("근태 기록 시각 순서가 올바르지 않습니다.");
                }
                if (previous.getType() == AttendanceType.CLOCK_IN || previous.getType() == AttendanceType.BREAK_END) {
                    seconds += Duration.between(previous.getRecordedAt(), current.getRecordedAt()).getSeconds();
                }
            }
            types.add(current.getType());
        }
        if (seconds > 86_400) throw new IllegalArgumentException("하루 근무시간은 24시간 이내여야 합니다.");
        return Math.toIntExact(seconds / 60);
    }
}
