package com.kiwisoft.jobportel1.Entity;

import jakarta.persistence.*;
import lombok.Data;

import java.util.Date;
import java.util.UUID;

@Entity
@Data
@Table(name = "clients")
public class Client {

    @Id
    @GeneratedValue
    private UUID id;

    private String name;

    private String contactEmail;
    private String contactPhone;

    @Enumerated(EnumType.STRING)
    private Status status = Status.ACTIVE;

    @Temporal(TemporalType.TIMESTAMP)
    private Date createdAt = new Date();

    @Temporal(TemporalType.TIMESTAMP)
    private Date updatedAt = new Date();

}