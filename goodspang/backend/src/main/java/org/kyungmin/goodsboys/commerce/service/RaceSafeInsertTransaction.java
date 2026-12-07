package org.kyungmin.goodsboys.commerce.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
class RaceSafeInsertTransaction {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void insertInNewTransaction(Runnable insertOperation) {
        insertOperation.run();
    }
}
