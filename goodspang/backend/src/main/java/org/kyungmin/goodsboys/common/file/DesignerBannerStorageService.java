package org.kyungmin.goodsboys.common.file;

import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.stereotype.Service;

@Service
public class DesignerBannerStorageService extends AbstractImageStorageService {

    public DesignerBannerStorageService(UploadProperties uploadProperties) {
        super(uploadProperties.getDesignerBannerDir(), "/uploads/designer-banner/", "디자이너 배너");
    }
}
