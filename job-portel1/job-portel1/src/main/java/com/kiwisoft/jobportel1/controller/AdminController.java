package com.kiwisoft.jobportel1.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.dto.CreateUserRequest;

import lombok.RequiredArgsConstructor;

import com.kiwisoft.jobportel1.Service.AdminService;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin")
public class AdminController {

	private final AdminService adminService;

    // Only ADMIN / SUPER_ADMIN (already enforced by SecurityConfig)
    @PostMapping("/create-partner")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<String> createPartner(@RequestBody CreateUserRequest req) {
        return ResponseEntity.ok(
                adminService.createUser(req, Role.PARTNER_USER)
        );
    }

    @PostMapping("/create-client")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<String> createClient(@RequestBody CreateUserRequest req) {
        return ResponseEntity.ok(
                adminService.createUser(req, Role.CLIENT_USER)
        );
    }
}