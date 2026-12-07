package com.example.storeflow_back.notification;

class WebPushSendException extends RuntimeException {
    WebPushSendException(Throwable cause) {
        super("웹 푸시 발송에 실패했습니다.", cause);
    }
}
