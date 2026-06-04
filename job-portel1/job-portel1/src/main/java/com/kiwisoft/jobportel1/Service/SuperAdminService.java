package com.kiwisoft.jobportel1.Service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SuperAdminService {

    private final UserRepository repo;

    private final PasswordEncoder passwordEncoder;

    public String createAdmin(User user) {

        if (repo.findByEmail(user.getEmail()).isPresent()) {
            throw new RuntimeException("Email already exists");
        }

        user.setRole(Role.ADMIN); // force role
        user.setPasswordHash(passwordEncoder.encode(user.getPasswordHash()));
        user.setActive(true);

        repo.save(user);

        return "Admin created successfully";
    }
}