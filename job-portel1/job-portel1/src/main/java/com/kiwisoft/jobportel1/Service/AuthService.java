package com.kiwisoft.jobportel1.Service;

import java.util.Date;
import java.util.HashMap;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.BlacklistedToken;
import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.PasswordResetToken;
import com.kiwisoft.jobportel1.Entity.RefreshToken;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.BlacklistedTokenRepository;
import com.kiwisoft.jobportel1.Repository.ClientRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.PasswordResetRepository;
import com.kiwisoft.jobportel1.Repository.RefreshTokenRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.LoginRequest;
import com.kiwisoft.jobportel1.dto.RegisterRequest;
import com.kiwisoft.jobportel1.security.JwtUtil;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final  RefreshTokenRepository refreshTokenRepository;
    private final BlacklistedTokenRepository blacklistRepo;
    private final PasswordResetRepository passwordResetRepository;
    private final PartnerRepository partnerRepository;
    private final ClientRepository clientRepository;

    // 🔹 REGISTER
    public String register(RegisterRequest request) {

        if (userRepository.findByEmail(request.getEmail()).isPresent()) {
            return "User already exists";
        }

        User user = new User();
        user.setEmail(request.getEmail());
        user.setFullName(request.getFullName());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));

        Role role = Role.valueOf(request.getRole());
        user.setRole(role);
        user.setActive(true);

        // 🔥 LINKING LOGIC
        if (role == Role.PARTNER_USER) {

            if (request.getPartnerId() == null) {
                return "partnerId is required for PARTNER_USER";
            }

            Partner partner = partnerRepository.findById(request.getPartnerId())
                    .orElse(null);

            if (partner == null) {
                return "Partner not found";
            }

            user.setPartner(partner);
            user.setClient(null); // ensure only one relation
        }

        else if (role == Role.CLIENT_USER) {

            if (request.getClientId() == null) {
                return "clientId is required for CLIENT_USER";
            }

            Client client = clientRepository.findById(request.getClientId())
                    .orElse(null);

            if (client == null) {
                return "Client not found";
            }

            user.setClient(client);
            user.setPartner(null);
        }

        // other roles → no relation
        else {
            user.setPartner(null);
            user.setClient(null);
        }

        userRepository.save(user);

        return "User registered successfully";
    }
    
    // 🔹 LOGIN
    public Map<String, String> login(LoginRequest request) {

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            return Map.of("message","Invalid password");
        }

        String accessToken = jwtUtil.generateAccessToken(user);
        String refreshToken = jwtUtil.generateRefreshToken(user);

        RefreshToken token = new RefreshToken();
        token.setToken(refreshToken);
        token.setEmail(user.getEmail());
        token.setRevoked(false);

        refreshTokenRepository.save(token);

        return Map.of(
                "accessToken", accessToken,
                "refreshToken", refreshToken
        );
    }

    // 🔹 REFRESH TOKEN
    @Transactional
    public ResponseEntity<?> refreshToken(HttpServletRequest request, HttpServletResponse response) {
        // Extract refresh token from cookie
        String refreshToken = extractTokenFromCookies(request);
        
        if (refreshToken == null) {
            Map<String, String> error = new HashMap<>();
            error.put("error", "Refresh token not found");
            error.put("message", "No JWT token found in cookies");
            return ResponseEntity.status(401).body(error);
        }

        try {
            // 1. Validate token exists in database
            RefreshToken tokenEntity = refreshTokenRepository.findByToken(refreshToken)
                    .orElse(null);
            
            if (tokenEntity == null) {
                Map<String, String> error = new HashMap<>();
                error.put("error", "Token not found");
                error.put("message", "Refresh token not found in database");
                return ResponseEntity.status(401).body(error);
            }

            // 2. Check if token is revoked
            if (tokenEntity.isRevoked()) {
                Map<String, String> error = new HashMap<>();
                error.put("error", "Token revoked");
                error.put("message", "Token has been revoked. Please login again.");
                return ResponseEntity.status(401).body(error);
            }

            // 3. Validate JWT token
            if (!jwtUtil.validateToken(refreshToken) || jwtUtil.isTokenExpired(refreshToken)) {
                // Mark as revoked if expired
                tokenEntity.setRevoked(true);
                refreshTokenRepository.save(tokenEntity);
                
                Map<String, String> error = new HashMap<>();
                error.put("error", "Invalid or expired refresh token");
                error.put("message", "Token has expired. Please login again.");
                return ResponseEntity.status(401).body(error);
            }

            // 4. Extract user email and find user
            String email = jwtUtil.extractUsername(refreshToken);
            User user = userRepository.findByEmail(email)
                    .orElse(null);
            
            if (user == null) {
                Map<String, String> error = new HashMap<>();
                error.put("error", "User not found");
                error.put("message", "User associated with token not found");
                return ResponseEntity.status(401).body(error);
            }

            // 5. Generate new access token
            String newAccessToken = jwtUtil.generateAccessToken(user);
            
            // 6. Set new JWT cookie
            setJwtCookie(response, newAccessToken);
            
            // 7. Return success response
            Map<String, Object> successResponse = new HashMap<>();
            successResponse.put("message", "Token refreshed successfully");
            successResponse.put("userId", user.getId());
            successResponse.put("email", user.getEmail());
            
            return ResponseEntity.ok(successResponse);
            
        } catch (Exception e) {
            Map<String, String> error = new HashMap<>();
            error.put("error", "Refresh failed");
            error.put("message", e.getMessage());
            return ResponseEntity.status(401).body(error);
        }
    }
    
    // Helper method to extract token from cookies
    private String extractTokenFromCookies(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("jwt".equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }
    
 // Helper method to set JWT cookie
    private void setJwtCookie(HttpServletResponse response, String token) {
        Cookie cookie = new Cookie("jwt", token);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setSecure(false); // Set to true in production with HTTPS
        cookie.setMaxAge(24 * 60 * 60); // 24 hours
        cookie.setAttribute("SameSite", "Lax"); // Important for cross-site requests
        response.addCookie(cookie);
    }
    

    // 🔹 LOGOUT
    public String logout(String accessToken, String refreshToken) {

        // blacklist access token
        BlacklistedToken blackToken = new BlacklistedToken();
        blackToken.setToken(accessToken);
        blackToken.setExpiryDate(jwtUtil.extractClaims(accessToken).getExpiration());
        blacklistRepo.save(blackToken);

        // revoke refresh token
        RefreshToken tokenEntity = refreshTokenRepository.findByToken(refreshToken)
                .orElseThrow(() -> new RuntimeException("Refresh token not found"));

        tokenEntity.setRevoked(true);
        refreshTokenRepository.save(tokenEntity);

        return "Logged out successfully";
    }

    // 🔹 FORGOT PASSWORD
    public Map<String, String> forgotPassword(String email) {

        userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        String otp = String.valueOf((int)(Math.random() * 900000) + 100000);

        PasswordResetToken token = new PasswordResetToken();
        token.setEmail(email);
        token.setOtp(otp);
        token.setExpiryTime(new Date(System.currentTimeMillis() + 5 * 60 * 1000));

        passwordResetRepository.save(token);

        return Map.of("message", "OTP sent", "otp", otp);
    }

    // 🔹 RESET PASSWORD
    public String resetPassword(String email, String otp, String newPassword) {

        PasswordResetToken token = passwordResetRepository
                .findByEmailAndOtp(email, otp)
                .orElseThrow(() -> new RuntimeException("Invalid OTP"));

        if (token.getExpiryTime().before(new Date())) {
            throw new RuntimeException("OTP expired");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        return "Password reset successful";
    }
}