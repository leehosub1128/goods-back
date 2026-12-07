package com.example.storeflow_back;

import com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest;
import com.example.storeflow_back.dto.IssueDto.IssueRequest;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.dto.MemberDto.SignUpRequest;
import com.example.storeflow_back.dto.NoticeDto.NoticeRequest;
import com.example.storeflow_back.dto.StoreDto.JoinStoreRequest;
import com.example.storeflow_back.dto.StoreDto.StoreRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

class StoreFlowBackApplicationTests {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void attendanceTypeIsRequired() {
        assertViolation(new AttendanceRequest(null, null, null), "type");
    }

    @Test
    void issueTitleIsRequired() {
        assertViolation(new IssueRequest(" ", "내용", IssueType.OTHER, null, null), "title");
    }

    @Test
    void signupPasswordRequiresEightCharacters() {
        assertViolation(new SignUpRequest("storeflow", "user@example.com", "short", "사용자", null, null), "password");
    }

    @Test
    void noticeContentIsRequired() {
        assertViolation(new NoticeRequest("공지", " ", false), "content");
    }

    @Test
    void storeNameIsRequired() {
        assertViolation(new StoreRequest(" ", null, null, null), "name");
    }

    @Test
    void storeJoinCodeIsRequired() {
        assertViolation(new JoinStoreRequest(" "), "joinCode");
    }

    private void assertViolation(Object request, String property) {
        assertTrue(validator.validate(request).stream()
                .map(ConstraintViolation::getPropertyPath)
                .anyMatch(path -> path.toString().equals(property)));
    }

}
