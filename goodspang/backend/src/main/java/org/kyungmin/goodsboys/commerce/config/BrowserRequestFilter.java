package org.kyungmin.goodsboys.commerce.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.Set;
import java.util.UUID;

/** Browser writes must originate from the configured frontend or this server. */
@Component
public class BrowserRequestFilter extends OncePerRequestFilter {
    private final String frontend;
    public BrowserRequestFilter(@Value("${app.frontend-url:http://localhost:5173}") String frontend) {
        this.frontend = frontend.replaceAll("/+$", "");
    }
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String requestId = UUID.randomUUID().toString();
        request.setAttribute("requestId", requestId);
        response.setHeader("X-Request-ID", requestId);
        if (!Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())) {
            String origin = request.getHeader("Origin");
            int port = request.getServerPort();
            String ownOrigin = request.getScheme() + "://" + request.getServerName()
                    + ((port == 80 && request.isSecure() == false) || (port == 443 && request.isSecure()) ? "" : ":" + port);
            boolean localAlias = frontend.equals("http://localhost:5173") && "http://127.0.0.1:5173".equals(origin);
            if ((origin != null && !origin.equals(frontend) && !origin.equals(ownOrigin) && !localAlias) ||
                    (origin == null && "cross-site".equals(request.getHeader("Sec-Fetch-Site")))) {
                response.sendError(403, "허용되지 않은 요청 출처입니다.");
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
