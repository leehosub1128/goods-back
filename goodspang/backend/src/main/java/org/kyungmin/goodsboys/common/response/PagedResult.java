package org.kyungmin.goodsboys.common.response;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import java.util.List;

public record PagedResult<T>(List<T> items, int page, int totalPages, long totalElements) {
    public static <T> PagedResult<T> from(Page<T> page) {
        return new PagedResult<>(page.getContent(), page.getNumber(), page.getTotalPages(), page.getTotalElements());
    }
    public static PageRequest request(int page, int size) {
        if (page < 0 || size < 1 || size > 100) throw new IllegalArgumentException("페이지 크기는 1~100입니다.");
        return PageRequest.of(page, size);
    }
}
