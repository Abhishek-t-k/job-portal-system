package com.kiwisoft.jobportel1.Repository;


import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Status;

public interface PartnerRepository extends JpaRepository<Partner, UUID> {
	Optional<Partner> findByContactEmail(String email);
	List<Partner> findByStatusNot(Status status);
}