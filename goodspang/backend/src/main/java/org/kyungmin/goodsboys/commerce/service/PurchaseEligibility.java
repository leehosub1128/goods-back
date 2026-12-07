package org.kyungmin.goodsboys.commerce.service;

import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.CustomProductStatus;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;

/** Checked again at order creation, not only when a cart item is first added. */
final class PurchaseEligibility {
    private PurchaseEligibility() {}

    static void requireSale(Product product) {
        if (product.getStatus() != ProductStatus.SALE || product.isShowcaseOnly()) {
            throw new CustomException(ErrorCode.PRODUCT_NOT_ORDERABLE);
        }
    }

    static void requireApproved(CustomProduct product) {
        requireSale(product.getProduct());
        if (product.getStatus() != CustomProductStatus.APPROVED
                && product.getStatus() != CustomProductStatus.ORDERABLE) {
            throw new CustomException(ErrorCode.CUSTOM_PRODUCT_NOT_ORDERABLE);
        }
    }
}
