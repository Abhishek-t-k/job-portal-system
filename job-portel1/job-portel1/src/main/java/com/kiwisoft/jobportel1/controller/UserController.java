package com.kiwisoft.jobportel1.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.Service.UserService;
import com.kiwisoft.jobportel1.dto.UserResponseDTO;
import com.kiwisoft.jobportel1.security.JwtUtil;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/users")
public class UserController {

	private final UserService userService;
	private final JwtUtil jwtUtil;
	private final UserRepository userRepository;


    // 🔹 GET all users
    @GetMapping
    public ResponseEntity<List<UserResponseDTO>> getAllUsers(@RequestParam(required = false) Boolean isActive) {
        List<UserResponseDTO> users = userService.getAllUsers(isActive);
        return ResponseEntity.ok(users);
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(Authentication authentication) {
        String email = authentication.getName();
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        Map<String, Object> response = new HashMap<>();
        response.put("id", user.getId());
        response.put("email", user.getEmail());
        response.put("fullName", user.getFullName());
        response.put("role", user.getRole());
        response.put("active", user.isActive());
        
        // 🔥 Add partner info with canSwitchRole
        if (user.getPartner() != null) {
            Map<String, Object> partnerInfo = new HashMap<>();
            partnerInfo.put("id", user.getPartner().getId());
            partnerInfo.put("name", user.getPartner().getName());
            partnerInfo.put("canSwitchRole", user.getPartner().isCanSwitchRole()); // Important!
            partnerInfo.put("isClient", user.getPartner().isClient());
            response.put("partner", partnerInfo);
        }
        
        // Add client info if exists
        if (user.getClient() != null) {
            Map<String, Object> clientInfo = new HashMap<>();
            clientInfo.put("id", user.getClient().getId());
            clientInfo.put("name", user.getClient().getName());
            response.put("client", clientInfo);
        }
        
        return ResponseEntity.ok(response);
    }
    
    // 🔹 GET user by ID
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getUserById(@PathVariable UUID id) {

        Map<String, Object> response = userService.getUserById(id);

        if (response.containsKey("error")) {
            return ResponseEntity.status(404).body(response);
        }

        return ResponseEntity.ok(response);
    }

    // 🔹 UPDATE user
    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateUser(@PathVariable UUID id,@RequestBody User user) {
        Map<String, Object> response = userService.updateUser(id, user);
        if (response.containsKey("error")) {
            return ResponseEntity.status(404).body(response);
        }
        return ResponseEntity.ok(response);
    }
    
    // 🔹 SOFT DELETE
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteUser(@PathVariable UUID id) {
        Map<String, String> response = userService.softDeleteUser(id);
        if (response.containsKey("error")) {
            return ResponseEntity.status(404).body(response);
        }
        return ResponseEntity.ok(response);
    }
    
    //switch
    @PutMapping("/{id}/switch-role")
    public ResponseEntity<?> switchRole(@PathVariable UUID id, HttpServletResponse response) {

        User user = (User) userService.switchRole(id);

        String newToken = jwtUtil.generateAccessToken(user);

        Cookie cookie = new Cookie("jwt", newToken);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setSecure(false);
        cookie.setMaxAge(24 * 60 * 60);

        response.addCookie(cookie);

        return ResponseEntity.ok(user);
    }
    
    
    
   
    
}