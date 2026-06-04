package com.kiwisoft.jobportel1.dto;

import lombok.Data;

@Data
public class UserResponseDTO {

    private Object id;
    private String fullName;
    private String email;
    private String role;
    private boolean isActive;

    private PartnerDTO partner;
    private ClientDTO client;
}