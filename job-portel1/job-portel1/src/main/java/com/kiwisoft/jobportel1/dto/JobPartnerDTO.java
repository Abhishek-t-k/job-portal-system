package com.kiwisoft.jobportel1.dto;

import java.util.UUID;

import lombok.Data;
@Data
public class JobPartnerDTO {
	 	private UUID id;
	    private String title;
	    private String description;
	    private Integer vacancyCount;
	    private String status;

}
