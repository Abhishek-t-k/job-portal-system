package com.kiwisoft.jobportel1.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Service.SuperAdminService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/super-admin")
public class SuperAdminController {

    private final SuperAdminService superAdminService;

    @PostMapping("/create-admin")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public String createAdmin(@RequestBody User user) {
        return superAdminService.createAdmin(user);
    }
}