package org.kyungmin.goodsboys.commerce.entity;

public enum MemberStatus {
    PENDING,  // 가입 완료 전(소셜로그인)
    ACTIVE,   // 활성
    INACTIVE, // 비활성
    WITHDRAWN // 삭제
}