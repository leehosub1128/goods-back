package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.StoreMemberRepository;
import com.example.storeflow_back.repository.StoreRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import java.util.LinkedHashSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@ControllerAdvice
@RequiredArgsConstructor
class StoreRealtimeBroadcaster implements ResponseBodyAdvice<Object> {

    private static final String DESTINATION = "/queue/store-updates";
    private static final Pattern STORE_PATH = Pattern.compile("^/stores/(\\d+)(?:/.*)?$");

    private final SimpMessagingTemplate messaging;
    private final StoreRepository stores;
    private final StoreMemberRepository memberships;

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType contentType,
                                  Class<? extends HttpMessageConverter<?>> converterType,
                                  ServerHttpRequest request, ServerHttpResponse response) {
        if (!(request instanceof ServletServerHttpRequest servletRequest)
                || !(response instanceof ServletServerHttpResponse servletResponse)
                || servletResponse.getServletResponse().getStatus() >= 400
                || !isMutation(servletRequest.getServletRequest())) {
            return body;
        }

        Matcher matcher = STORE_PATH.matcher(servletRequest.getURI().getPath());
        if (!matcher.matches()) return body;

        Long storeId = Long.valueOf(matcher.group(1));
        String type = servletRequest.getServletRequest().getMethod().equals("DELETE")
                && servletRequest.getURI().getPath().equals("/stores/" + storeId)
                ? "STORE_MEMBERSHIP_REFRESH"
                : "STORE_REFRESH";
        stores.findById(storeId).ifPresent(store -> broadcast(storeId, store, type));
        return body;
    }

    private void broadcast(Long storeId, Store store, String type) {
        LinkedHashSet<Long> recipientIds = new LinkedHashSet<>();
        recipientIds.add(store.getOwner().getMemberId());
        recipientIds.addAll(memberships.findActiveMemberIdsByStoreId(storeId));
        StoreRealtimeUpdate update = new StoreRealtimeUpdate(type, storeId);
        recipientIds.forEach(memberId -> messaging.convertAndSendToUser(
                String.valueOf(memberId), DESTINATION, update));
    }

    private boolean isMutation(HttpServletRequest request) {
        return switch (request.getMethod()) {
            case "POST", "PUT", "PATCH", "DELETE" -> true;
            default -> false;
        };
    }
}
