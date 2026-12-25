package com.sumeet.gateway;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Check signed tokens at ingress. Services also load current account state for authorization. */
@Component
class BearerFilter extends OncePerRequestFilter {
    private final JwtParser parser;
    private final GenerationLimit limit = new GenerationLimit();

    BearerFilter(@Value("${JWT_SECRET}") String secret) {
        parser = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8))).build();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String token = request.getHeader("Authorization");
        String path = request.getRequestURI();
        boolean open = "OPTIONS".equals(request.getMethod()) ||
            ("GET".equals(request.getMethod()) && path.matches("/resumes/public/[0-9a-f-]+")) ||
            ("GET".equals(request.getMethod()) && path.equals("/applications/counts")) ||
            ("POST".equals(request.getMethod()) && path.matches("/jobs/[0-9]+/view")) ||
            path.equals("/auth/login") || path.equals("/auth/signup") ||
            ("GET".equals(request.getMethod()) && path.matches("/(jobs|companies|metadata)(/[0-9]+)?"));
        if (!open) {
            try {
                if (token == null || !token.startsWith("Bearer ")) {
                    response.setStatus(401);
                    return;
                }
                var claims = parser.parseSignedClaims(token.substring(7)).getPayload();
                if (GenerationLimit.applies(request.getMethod(),request.getRequestURI())) {
                    if (!(claims.get("userId") instanceof Number uid)) {
                        response.setStatus(401);
                        return;
                    }
                    int wait = limit.retryAfter(uid.longValue(),java.time.Instant.now().getEpochSecond());
                    if (wait > 0) {
                        response.setStatus(429);
                        response.setHeader("Retry-After",Integer.toString(wait));
                        response.setContentType("application/json");
                        response.getWriter().write("{\"message\":\"Too many AI requests. Wait "+wait+" seconds.\"}");
                        return;
                    }
                }
            } catch (JwtException | IllegalArgumentException invalid) {
                response.setStatus(401);
                return;
            }
        }
        chain.doFilter(request,response);
    }
}
