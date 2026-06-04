package com.kiwisoft.jobportel1.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.Status;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.ClientRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.ClientDTO;
import com.kiwisoft.jobportel1.dto.PartnerDTO;
import com.kiwisoft.jobportel1.dto.UserResponseDTO;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PartnerRepository partnerRepository;
    private final ClientRepository clientRepository;


    // 🔹 Get all active users
    public List<UserResponseDTO> getAllUsers(Boolean isActive) {

        List<User> users = (isActive == null)
                ? userRepository.findAll()
                : userRepository.findByIsActive(isActive);

        return users.stream()
                .map(this::mapUser)
                .toList();
    }

    // 🔹 Get user by ID
    public Map<String, Object> getUserById(UUID id) {
        Optional<User> optionalUser = userRepository.findById(id);
        if (optionalUser.isEmpty()) {
            return Map.of("error", "User not found");
        }
        User user = optionalUser.get();
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("email", user.getEmail());
        map.put("fullName", user.getFullName());
        map.put("role", user.getRole().name());
        map.put("isActive", user.isActive());
        return map;
    }

    // 🔹 Update user
    public Map<String, Object> updateUser(UUID id, User updatedUser) {
        Optional<User> optionalUser = userRepository.findById(id);
        if (optionalUser.isEmpty()) {
            return Map.of("error", "User not found");
        }
        User user = optionalUser.get();
        // update only required fields
        if (updatedUser.getFullName() != null) {
            user.setFullName(updatedUser.getFullName());
        }
        userRepository.save(user);
        // 🔥 return filtered response (no password)
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("email", user.getEmail());
        map.put("fullName", user.getFullName());
        map.put("role", user.getRole().name());
        map.put("isActive", user.isActive());
        return map;
    }

    // 🔹 Soft delete
    public Map<String, String> softDeleteUser(UUID id) {
        Optional<User> optionalUser = userRepository.findById(id);
        if (optionalUser.isEmpty()) {
            return Map.of("error", "User not found");
        }
        User user = optionalUser.get();
        if (!user.isActive()) {
            return Map.of("error", "User already deleted");
        }
        user.setActive(false);
        userRepository.save(user);
        return Map.of("message", "User deleted successfully");
    }
    
    
    //switch
    public User switchRole(UUID userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // =========================
        // 🔥 PARTNER → CLIENT
        // =========================
        if (Role.PARTNER_USER.equals(user.getRole())) {

            Partner partner = user.getPartner();
            if (partner == null) {
            	throw new RuntimeException("Partner not linked");
            }

            // 🔴 deactivate partner
            partner.setStatus(Status.INACTIVE);
            partner.setClient(true);
            partnerRepository.save(partner);

            // 🔴 find or create client
            Client client = clientRepository
                    .findByContactEmail(partner.getContactEmail())
                    .orElseGet(() -> {
                        Client c = new Client();
                        c.setName(partner.getName());
                        c.setContactEmail(partner.getContactEmail());
                        c.setContactPhone(partner.getContactPhone());
                        c.setStatus(Status.ACTIVE);
                        return clientRepository.save(c);
                    });

            // 🔴 activate client
            client.setStatus(Status.ACTIVE);
            clientRepository.save(client);

            // 🔴 update user
            user.setClient(client);
            user.setPartner(partner);
            user.setRole(Role.CLIENT_USER);
        }

        // =========================
        // 🔥 CLIENT → PARTNER
        // =========================
        else if (Role.CLIENT_USER.equals(user.getRole())) {

            Client client = user.getClient();
            if (client == null) {
            	throw new RuntimeException("Client not linked");
            }

            // 🔴 deactivate client
            client.setStatus(Status.INACTIVE);
            clientRepository.save(client);

            // 🔴 find or create partner
            Partner partner = partnerRepository
                    .findByContactEmail(client.getContactEmail())
                    .orElseGet(() -> {
                        Partner p = new Partner();
                        p.setName(client.getName());
                        p.setContactEmail(client.getContactEmail());
                        p.setContactPhone(client.getContactPhone());
                        p.setStatus(Status.ACTIVE);
                        return partnerRepository.save(p);
                    });

            // 🔴 activate partner
            partner.setStatus(Status.ACTIVE);
            partner.setClient(false);
            partnerRepository.save(partner);

            // 🔴 update user
            user.setPartner(partner);
            user.setClient(client);
            user.setRole(Role.PARTNER_USER);
        }

        else {
            throw new RuntimeException("Invalid role for switching");
        }

        userRepository.save(user);

        return user;
    }
    
    
   
    
    
    //mapUser(Response)
    private UserResponseDTO mapUser(User user) {

        UserResponseDTO dto = new UserResponseDTO();

        dto.setId(user.getId());
        dto.setEmail(user.getEmail());
        dto.setFullName(user.getFullName());
        dto.setRole(user.getRole().name());
        dto.setActive(user.isActive());

        if (user.getPartner() != null) {
            PartnerDTO p = new PartnerDTO();
            p.setPartner_id(user.getPartner().getId());
            p.setName(user.getPartner().getName());
            p.setClient(user.getPartner().isClient());
            p.setStatus(user.getPartner().getStatus().name());

            dto.setPartner(p);
        }

        if (user.getClient() != null) {
            ClientDTO c = new ClientDTO();
            c.setClient_id(user.getClient().getId());
            c.setName(user.getClient().getName());
            c.setStatus(user.getClient().getStatus().name());

            dto.setClient(c);
        }

        return dto;
    }
    
    //get current user
    public UserResponseDTO getCurrentUser() {
        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow();

        return mapUser(user);
    }
}