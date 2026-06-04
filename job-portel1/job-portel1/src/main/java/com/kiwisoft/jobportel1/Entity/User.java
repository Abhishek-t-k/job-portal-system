package com.kiwisoft.jobportel1.Entity;


import java.util.Date;
import java.util.UUID;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Data
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password")
    private String passwordHash;

    private String fullName;

    @Enumerated(EnumType.STRING)
    private Role role;
    
    // 🔥 Relationship with Partner
    @ManyToOne
    @JoinColumn(name = "partner_id")
    private Partner partner;

    // 🔥 Relationship with Client
    @ManyToOne
    @JoinColumn(name = "client_id")
    private Client client;

    private boolean isActive = true;

    @Temporal(TemporalType.TIMESTAMP)
    private Date createdAt = new Date();

    @Temporal(TemporalType.TIMESTAMP)
    private Date updatedAt = new Date();

	
}