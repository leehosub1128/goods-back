package org.kyungmin.goodsboys.commerce.service;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import java.math.BigDecimal;

class SimulationCheckoutTest {
    @Test void defaultModeBlocksAllNewChargesBeforeAccessingOrdersOrProvider() {
        var service = new OrderService(null, null, null, null, null, null, null);
        for (Runnable operation : java.util.List.<Runnable>of(
                () -> service.createOrder(1L, null),
                () -> service.createCharacterOrder(1L, "book-owl"),
                () -> service.confirmPayment(1L, "order", "key", BigDecimal.ONE))) {
            assertThatThrownBy(operation::run).isInstanceOfSatisfying(CustomException.class,
                    ex -> org.assertj.core.api.Assertions.assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.LIVE_CHECKOUT_DISABLED));
        }
    }
}
