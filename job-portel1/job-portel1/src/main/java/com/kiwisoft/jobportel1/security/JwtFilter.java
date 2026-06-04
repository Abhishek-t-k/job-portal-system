package com.kiwisoft.jobportel1.security;

import java.io.IOException;
import java.util.List;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.kiwisoft.jobportel1.Repository.BlacklistedTokenRepository;
import io.jsonwebtoken.Claims;

@Component
@RequiredArgsConstructor
@Slf4j
public class JwtFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final BlacklistedTokenRepository blacklistRepo;
    
    private String getTokenFromRequest(HttpServletRequest request) {
        // First try cookie
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("jwt".equals(cookie.getName())) {
                    String token = cookie.getValue();
                    System.out.println("✅ Found JWT in cookie: " + token.substring(0, Math.min(50, token.length())) + "...");
                    return token;
                }
            }
        }
        
       
        
        log.info("❌ No JWT found in request");
        return null;
    }
    
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return path.equals("/auth/login") || 
               path.equals("/auth/logout") ||
               path.equals("/auth/refresh");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                   HttpServletResponse response,
                                   FilterChain filterChain)
            throws ServletException, IOException {

        String path = request.getServletPath();
        log.info("=== JWT FILTER ===");
        log.info("Path: " + path);
        
        String token = getTokenFromRequest(request);

        if (token == null) {
            log.info("No token, continuing chain");
            filterChain.doFilter(request, response);
            return;
        }
        
        try {
            // Check blacklist
            if (blacklistRepo.findByToken(token).isPresent()) {
                log.info("Token is blacklisted");
                filterChain.doFilter(request, response);
                return;
            }

            // Extract claims
            Claims claims = jwtUtil.extractClaims(token);
            String username = claims.getSubject();
            String role = claims.get("role", String.class);
            
            log.info("Username: " + username);
            log.info("Role: " + role);
            
            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(
                                username,
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role))
                        );
                SecurityContextHolder.getContext().setAuthentication(auth);
                log.info("✅ Authentication set for: " + username);
            }
            
            filterChain.doFilter(request, response);
            
        }catch (Exception e) {
            log.info("JWT Filter error: " + e.getMessage());

            SecurityContextHolder.clearContext(); // 🔥 important
            log.error("JWT ERROR", e);
            request.setAttribute("JWT_ERROR_HANDLED", true);

            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\": \"Invalid or corrupted token\"}");
            return;
        }
    }
}