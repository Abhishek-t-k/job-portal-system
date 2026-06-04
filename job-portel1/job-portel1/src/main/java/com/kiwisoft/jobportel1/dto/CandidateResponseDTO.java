package com.kiwisoft.jobportel1.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import lombok.Data;
@Data
public class CandidateResponseDTO {

    private UUID id;
    private String fullName;
    private String email;
    private String phone;
    private List<Map<String, Object>> applications;

}
