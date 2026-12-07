package com.example.storeflow_back.notification;

@com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
record WebPushPayload(String title, String body, String type, Long storeId, Long issueId) {
}
