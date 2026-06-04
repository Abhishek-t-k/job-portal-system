package com.kiwisoft.jobportel1.Repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.kiwisoft.jobportel1.Entity.BlacklistedToken;

public interface BlacklistedTokenRepository extends JpaRepository<BlacklistedToken, Long> {

    Optional<BlacklistedToken> findByToken(String token);
}