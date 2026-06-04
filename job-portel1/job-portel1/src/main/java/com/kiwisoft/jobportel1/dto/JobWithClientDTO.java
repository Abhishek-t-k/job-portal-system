package com.kiwisoft.jobportel1.dto;

import lombok.Data;
import java.util.UUID;

@Data
public class JobWithClientDTO {
    private UUID id;
    private String title;
    private String description;
    private Integer vacancy;
    private String status;
    private ClientDTO client;  // Embed client info
}