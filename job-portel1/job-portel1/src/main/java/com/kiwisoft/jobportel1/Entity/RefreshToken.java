package com.kiwisoft.jobportel1.Entity;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Data
@Table(name = "refresh_tokens")
public class RefreshToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false, length = 500)
    private String token;

    private String email;

    private boolean revoked = false;

}
