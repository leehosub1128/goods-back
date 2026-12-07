package org.kyungmin.goodsboys.common.file;

import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.stereotype.Service;

@Service
public class ProductImageStorageService extends AbstractImageStorageService {

    public ProductImageStorageService(UploadProperties uploadProperties) {
        super(uploadProperties.getProductDir(), "/uploads/product/", "상품");
    }
}
