package com.kiwisoft.jobportel1.controller;

import java.util.Map;
import java.util.UUID;

import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.Service.PartnerService;
import com.kiwisoft.jobportel1.security.JwtUtil;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@RestController
@RequiredArgsConstructor
@Slf4j
@RequestMapping("/partners")
public class PartnerController {

    private final PartnerService partnerService;
    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;

    // 🔹 CREATE
    @PostMapping
    public ResponseEntity<?> create(@RequestBody Partner partner) {
        return ResponseEntity.ok(partnerService.createPartner(partner));
    }

    // 🔹 GET ALL
    @GetMapping
    public ResponseEntity<?> getAll() {
        return ResponseEntity.ok(partnerService.getAllPartners());
    }

    // 🔹 GET BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(partnerService.getPartnerById(id));
    }

    // 🔹 UPDATE
    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable UUID id,
                                    @RequestBody Partner partner) {
        return ResponseEntity.ok(partnerService.updatePartner(id, partner));
    }

    @DeleteMapping("/{partnerId}")
    public ResponseEntity<?> deletePartner(@PathVariable UUID partnerId){
    	return ResponseEntity.ok(partnerService.deletePartner(partnerId));
    }
    // 🔹 BLOCK
    @PutMapping("/{id}/block")
    public ResponseEntity<?> blockPartner(@PathVariable UUID id) {
        return ResponseEntity.ok(partnerService.blockPartner(id));
    }
    
    @PutMapping("/{id}/unblock")
    public ResponseEntity<?> unblockPartner(@PathVariable UUID id) {
        return ResponseEntity.ok(partnerService.unblockPartner(id));
    }
    
    @GetMapping("/analytics")
    public String analytics() {
    	return partnerService.analytics();
    }
    
    //job asign to partner
    @GetMapping("/{id}/jobs")
    public ResponseEntity<?> getpartnerjobs(@PathVariable UUID id){
    	return ResponseEntity.ok(partnerService.getPartnersJob(id));
    }
    
    @PutMapping("/{partnerId}/switch-to-client")
    public ResponseEntity<?> switchPartnerToClient(
            @PathVariable UUID partnerId,
            HttpServletRequest request,
            HttpServletResponse response) {
        
        log.info("=== SWITCH TO CLIENT CONTROLLER ===");
        
        // Get token from cookie
        String token = null;
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("jwt".equals(cookie.getName())) {
                    token = cookie.getValue();
                    log.info("Found JWT token");
                    break;
                }
            }
        }
        
        if (token == null) {
            return ResponseEntity.status(401).body(Map.of("error", "No token found"));
        }
        
        try {
            String email = jwtUtil.extractUsernameEvenIfExpired(token);
            log.info("Email: " + email);
            
            User currentUser = userRepository.findByEmail(email)
                    .orElseThrow(() -> new RuntimeException("User not found"));
            
            log.info("Role: " + currentUser.getRole());
            
            if (currentUser.getRole() != Role.ADMIN && currentUser.getRole() != Role.SUPER_ADMIN) {
                return ResponseEntity.status(403).body(Map.of("error", "Forbidden"));
            }
            
            User updatedUser = partnerService.switchRoleByPartnerId(partnerId);
            
            String newToken = jwtUtil.generateAccessToken(updatedUser);
            
            String cookieValue = String.format(
                "jwt=%s; Path=/; Max-Age=%d; HttpOnly; SameSite=Lax",
                newToken,
                24 * 60 * 60
            );
            response.setHeader("Set-Cookie", cookieValue);
            
            return ResponseEntity.ok(updatedUser);
            
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }
    
       
        
        // Admin makes partner a client (gives permission)
        @PutMapping("/{id}/make-client")
        @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
        public ResponseEntity<?> makeClient(@PathVariable UUID id) {
            return ResponseEntity.ok(partnerService.makeClient(id));
        }
        
        // Admin grants switch permission to partner
        @PutMapping("/{id}/grant-switch-permission")
        @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
        public ResponseEntity<?> grantSwitchPermission(@PathVariable UUID id) {
            return ResponseEntity.ok(partnerService.grantSwitchPermission(id));
        }
        
        // Admin revokes switch permission
        @PutMapping("/{id}/revoke-switch-permission")
        @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
        public ResponseEntity<?> revokeSwitchPermission(@PathVariable UUID id) {
            return ResponseEntity.ok(partnerService.revokeSwitchPermission(id));
        }
        
        // Partner switches their own role
        @PutMapping("/{id}/switch-own-role")
        @PreAuthorize("hasAnyRole('PARTNER_USER', 'CLIENT_USER')")
        public ResponseEntity<?> switchOwnRole(@PathVariable UUID id, Authentication authentication) {
            return ResponseEntity.ok(partnerService.switchOwnRole(id, authentication));
        }
        
    
    
}