package com.kiwisoft.jobportel1.Entity;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "jobs")
@Data
public class Job {

    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "client_id")
    private Client client;

    private String title;
    private String description;

    private Integer vacancyCount;

    @Enumerated(EnumType.STRING)
    private JobStatus status = JobStatus.OPEN;
    
    @ManyToOne
    @JoinColumn(name = "created_by")
    private User createdBy;
}