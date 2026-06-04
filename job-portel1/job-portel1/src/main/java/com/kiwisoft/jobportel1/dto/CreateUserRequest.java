package com.kiwisoft.jobportel1.dto;

import lombok.Data;

@Data
public class CreateUserRequest {
    private String email;
    private String password;   // plain password from client
    private String fullName;
}
