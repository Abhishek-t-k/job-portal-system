package com.kiwisoft.jobportel1.dto;

import lombok.Data;
import java.util.UUID;

@Data
public class JobResponseDTO {

    private UUID id;
    private String title;
    private String description;
    private Integer vacancyCount;
    private String status;

    private UUID clientId;
    private String clientName;
}