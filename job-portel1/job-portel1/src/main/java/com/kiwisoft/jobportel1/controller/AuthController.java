package com.kiwisoft.jobportel1.controller;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.Service.AuthService;
import com.kiwisoft.jobportel1.dto.LoginRequest;
import com.kiwisoft.jobportel1.dto.RegisterRequest;
import com.kiwisoft.jobportel1.security.JwtUtil;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/auth")
public class AuthController {

	
	private final AuthService authService;
	private final JwtUtil jwtUtil;
	private final UserRepository userRepository;
    @PostMapping("/register")
    public String register(@RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request,
                                  HttpServletResponse response) {

        Map<String, String> tokens = authService.login(request);

        if (tokens.containsKey("message")) {
            return ResponseEntity.status(401).body(tokens);
        }
        
        String accessToken = tokens.get("accessToken");
        String refreshToken = tokens.get("refreshToken");

        // IMPORTANT: Use manual header setting instead of Cookie object
        String jwtCookie = String.format(
            "jwt=%s; Path=/; HttpOnly; Max-Age=%d; SameSite=Lax",
            accessToken,
            15 * 60  // 15 minutes in seconds
        );
        response.addHeader("Set-Cookie", jwtCookie);
        
        String refreshCookie = String.format(
            "refreshToken=%s; Path=/; HttpOnly; Max-Age=%d; SameSite=Lax",
            refreshToken,
            7 * 24 * 60 * 60  // 7 days in seconds
        );
        response.addHeader("Set-Cookie", refreshCookie);
        
        // Also set CSRF cookie
        String csrfCookie = String.format(
            "XSRF-TOKEN=%s; Path=/; Max-Age=%d; SameSite=Lax",
            UUID.randomUUID().toString(),
            24 * 60 * 60
        );
        response.addHeader("Set-Cookie", csrfCookie);
        
        System.out.println("=== COOKIES SET ===");
        System.out.println("JWT Cookie: " + jwtCookie);
        System.out.println("Refresh Cookie: " + refreshCookie);
        
        return ResponseEntity.ok(Map.of(
            "message", "Login successful"
        ));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(HttpServletRequest request, HttpServletResponse response) {
        // Get refresh token from cookie
        String refreshToken = null;
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("refreshToken".equals(cookie.getName())) {
                    refreshToken = cookie.getValue();
                    break;
                }
            }
        }
        
        if (refreshToken == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Refresh token not found"));
        }
        
        try {
            String email = jwtUtil.extractUsername(refreshToken);
            User user = userRepository.findByEmail(email)
                    .orElseThrow(() -> new RuntimeException("User not found"));
            
            String newAccessToken = jwtUtil.generateAccessToken(user);
            
            // IMPORTANT: Remove old JWT cookie
            Cookie clearJwtCookie = new Cookie("jwt", "");
            clearJwtCookie.setPath("/");
            clearJwtCookie.setMaxAge(0);
            response.addCookie(clearJwtCookie);
            
            // Set new JWT cookie
            Cookie jwtCookie = new Cookie("jwt", newAccessToken);
            jwtCookie.setHttpOnly(true);
            jwtCookie.setPath("/");
            jwtCookie.setSecure(false);
            jwtCookie.setMaxAge(15 * 60); // 15 minutes
            jwtCookie.setAttribute("SameSite", "Lax");
            response.addCookie(jwtCookie);
            
            System.out.println("=== REFRESH TOKEN ===");
            System.out.println("New JWT cookie set for user: " + email);
            
            return ResponseEntity.ok(Map.of(
                "message", "Token refreshed successfully",
                "accessToken", newAccessToken
            ));
            
        } catch (Exception e) {
            return ResponseEntity.status(401).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request,
                                   HttpServletResponse response) {

        String accessToken = null;
        String refreshToken = null;

        // 🔥 read cookies
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {

                if ("jwt".equals(cookie.getName())) {
                    accessToken = cookie.getValue();
                }

                if ("refreshToken".equals(cookie.getName())) {
                    refreshToken = cookie.getValue();
                }
            }
        }

        // 🔥 call service
        String message = authService.logout(accessToken, refreshToken);

        // 🔥 clear cookies
        Cookie jwtCookie = new Cookie("jwt", null);
        jwtCookie.setHttpOnly(true);
        jwtCookie.setPath("/");
        jwtCookie.setMaxAge(0);

        Cookie refreshCookie = new Cookie("refreshToken", null);
        refreshCookie.setHttpOnly(true);
        refreshCookie.setPath("/");
        refreshCookie.setMaxAge(0);

        Cookie csrfCookie = new Cookie("XSRF-TOKEN", null);
        csrfCookie.setMaxAge(0);
        csrfCookie.setPath("/");

        response.addCookie(csrfCookie);
        response.addCookie(jwtCookie);
        response.addCookie(refreshCookie);

        return ResponseEntity.ok(Map.of("message", message,
        		"accessToken", accessToken));
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgotPassword(@RequestBody Map<String, String> request) {
        return authService.forgotPassword(request.get("email"));
    }

    @PostMapping("/reset-password")
    public String resetPassword(@RequestBody Map<String, String> request) {
        return authService.resetPassword(
                request.get("email"),
                request.get("otp"),
                request.get("newPassword")
        );
    }
    
    @GetMapping("/debug/token")
    public ResponseEntity<?> debugToken(HttpServletRequest request) {
        Map<String, Object> debug = new HashMap<>();
        
        // Get cookies
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("jwt".equals(cookie.getName())) {
                    String token = cookie.getValue();
                    debug.put("jwt_token_present", true);
                    debug.put("jwt_token_length", token.length());
                    
                    try {
                        String email = jwtUtil.extractUsernameEvenIfExpired(token);
                        debug.put("email_from_token", email);
                        debug.put("token_expired", jwtUtil.isTokenExpired(token));
                        debug.put("token_valid", jwtUtil.validateToken(token));
                        
                        // Get role from token
                        io.jsonwebtoken.Claims claims = jwtUtil.extractClaims(token);
                        debug.put("role_from_token", claims.get("role", String.class));
                    } catch (Exception e) {
                        debug.put("token_error", e.getMessage());
                    }
                }
            }
        }
        
        // Check authentication
        org.springframework.security.core.Authentication auth = 
            org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        debug.put("authentication_exists", auth != null);
        if (auth != null) {
            debug.put("auth_name", auth.getName());
        }
        
        return ResponseEntity.ok(debug);
    }
}