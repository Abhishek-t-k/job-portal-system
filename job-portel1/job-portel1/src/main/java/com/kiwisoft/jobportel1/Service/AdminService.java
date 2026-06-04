package com.kiwisoft.jobportel1.Service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.CreateUserRequest;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository repo;

    private final PasswordEncoder passwordEncoder;

    public String createUser(CreateUserRequest req, Role role) {

        if (repo.findByEmail(req.getEmail()).isPresent()) {
            return "Email already exists";
        }

        User user = new User();
        user.setEmail(req.getEmail());
        user.setFullName(req.getFullName());
        user.setRole(role);
        user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        user.setActive(true);

        repo.save(user);

        return role + " created successfully";
    }
}