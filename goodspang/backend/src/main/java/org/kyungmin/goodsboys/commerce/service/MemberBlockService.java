package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.MemberBlock;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.common.exception.*;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @RequiredArgsConstructor
@Transactional("commerceTransactionManager")
public class MemberBlockService {
    private final MemberBlockRepository blocks;
    private final MemberRepository members;
    private final DesignerFollowRepository follows;
    public record BlockedMember(Long memberId, String nickname) {}

    // Follow and block writes take the same ordered locks, so neither can bypass the other concurrently.
    public void lockPair(Long a, Long b) {
        if (a.equals(b)) throw new IllegalArgumentException("자기 자신은 차단하거나 팔로우할 수 없습니다.");
        members.findByIdForUpdate(Math.min(a, b)).orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        members.findByIdForUpdate(Math.max(a, b)).orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
    }
    public void requireUnblocked(Long a, Long b) {
        if (blocks.existsByBlockerIdAndBlockedId(a, b) || blocks.existsByBlockerIdAndBlockedId(b, a))
            throw new IllegalArgumentException("차단 관계에서는 팔로우할 수 없습니다.");
    }
    public void block(Long actor, Long target) {
        lockPair(actor, target);
        if (!blocks.existsByBlockerIdAndBlockedId(actor, target)) blocks.save(new MemberBlock(actor, target));
        follows.deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(actor, target);
        follows.deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(target, actor);
    }
    public void unblock(Long actor, Long target) {
        lockPair(actor, target);
        blocks.deleteByBlockerIdAndBlockedId(actor, target);
    }
    @Transactional(value = "commerceTransactionManager", readOnly = true)
    public Page<BlockedMember> list(Long actor, int page) {
        if (page < 0) throw new IllegalArgumentException("페이지가 올바르지 않습니다.");
        return blocks.findByBlockerId(actor, PageRequest.of(page, 20, Sort.by("id").descending()))
                .map(b -> new BlockedMember(b.getBlockedId(), members.findById(b.getBlockedId())
                        .map(m -> m.getNickname()).orElse("탈퇴한 회원")));
    }
}
