package com.kiwisoft.jobportel1.dto;

import lombok.Data;

@Data
public class PartnerDTO {

    private Object partner_id;
    private String name;
    private boolean isClient;
    private String status;
}