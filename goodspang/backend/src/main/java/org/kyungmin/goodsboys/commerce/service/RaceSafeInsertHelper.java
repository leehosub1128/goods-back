package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RaceSafeInsertHelper {

    private final RaceSafeInsertTransaction raceSafeInsertTransaction;

    public void insertIgnoringDuplicate(Runnable insertOperation) {
        try {
            raceSafeInsertTransaction.insertInNewTransaction(insertOperation);
        } catch (DataIntegrityViolationException e) {
            // 동시 요청이 이미 같은 행을 만든 경우 — 호출자의 의도(추가)는 이미
            // 충족된 상태이므로 실패로 취급하지 않는다. insertInNewTransaction은
            // REQUIRES_NEW 트랜잭션에서 실행되며 예외를 잡지 않고 그대로 던지므로,
            // Spring이 그 트랜잭션만 정상적으로 롤백한 뒤 예외를 재던진다 — 그래서
            // 여기서 캐치해도 UnexpectedRollbackException 없이 안전하다.
            // (이 메서드 자체를 @Transactional로 두고 내부에서 잡으면, 이미 rollback-only로
            // 마킹된 같은 트랜잭션을 커밋하려다 UnexpectedRollbackException이 터진다.)
        }
    }
}
