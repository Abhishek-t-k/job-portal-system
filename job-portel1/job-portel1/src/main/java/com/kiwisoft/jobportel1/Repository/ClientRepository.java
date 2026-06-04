package com.kiwisoft.jobportel1.Repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Client;

public interface ClientRepository extends JpaRepository<Client, UUID> {
	Optional<Client> findByContactEmail(String email);

}
