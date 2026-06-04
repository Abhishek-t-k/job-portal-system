package com.kiwisoft.jobportel1.dto;

import java.util.UUID;

import lombok.Data;

@Data
public class RegisterRequest {
    private String email;
    private String password;
    private String fullName;
    private String role;       // e.g. "PARTNER_USER"
    private UUID partnerId;    // optional
    private UUID clientId;     // optional
}