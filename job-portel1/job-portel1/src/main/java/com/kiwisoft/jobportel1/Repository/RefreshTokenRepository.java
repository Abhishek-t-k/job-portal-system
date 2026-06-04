package com.kiwisoft.jobportel1.Repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.RefreshToken;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByToken(String token);
}