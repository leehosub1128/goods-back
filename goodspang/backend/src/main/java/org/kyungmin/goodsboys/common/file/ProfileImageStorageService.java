package org.kyungmin.goodsboys.common.file;

import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.stereotype.Service;

@Service
public class ProfileImageStorageService extends AbstractImageStorageService {

    public ProfileImageStorageService(UploadProperties uploadProperties) {
        super(uploadProperties.getProfileDir(), "/uploads/profile/", "프로필");
    }
}
