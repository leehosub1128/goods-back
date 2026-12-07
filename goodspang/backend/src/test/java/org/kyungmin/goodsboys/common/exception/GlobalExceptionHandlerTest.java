package org.kyungmin.goodsboys.common.exception;

import org.junit.jupiter.api.Test;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {
    @Test
    void oversizedUploadIsAClientErrorInsteadOfInternalServerError() {
        var response = new GlobalExceptionHandler().handleUploadTooLarge(new MaxUploadSizeExceededException(5_242_880));
        assertThat(response.getStatusCode().value()).isEqualTo(413);
        assertThat(response.getBody().getMessage()).contains("5MB");
    }
}
