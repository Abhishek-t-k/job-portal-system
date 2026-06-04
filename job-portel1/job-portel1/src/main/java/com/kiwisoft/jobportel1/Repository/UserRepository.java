package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;

public interface UserRepository extends JpaRepository<User, UUID> {
	Optional<User> findByEmail(String email);
	List<User> findByIsActive(boolean isActive);
	Optional<User> findByPartner(Partner partner);
	Optional<User> findByClientId(UUID clientId);
	Optional<User> findByPartnerId(UUID partnerId);
	Optional<User> findFirstByRole(Role role);
	Optional<User> findByClient(Client client);
}
