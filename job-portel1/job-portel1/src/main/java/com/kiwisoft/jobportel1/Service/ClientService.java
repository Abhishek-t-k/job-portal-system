package com.kiwisoft.jobportel1.Service;

import java.util.*;
import java.util.stream.Collectors;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Entity.Job;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.Status;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.ClientRepository;
import com.kiwisoft.jobportel1.Repository.JobRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.ClientDTO;
import com.kiwisoft.jobportel1.dto.JobWithClientDTO;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ClientService {

    private final ClientRepository clientRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JobRepository jobRepository;
    
    // 🔹 CREATE
    public Map<String, Object> createClient(Client client) {

        if (client.getName() == null || client.getName().isEmpty()) {
            return Map.of("error", "Client name is required");
        }

        if (client.getContactEmail() == null || client.getContactEmail().isEmpty()) {
            return Map.of("error", "Client email is required");
        }

        // 🔹 Save Client
        Client savedClient = clientRepository.save(client);

        // 🔹 Check if user already exists
        if (userRepository.findByEmail(savedClient.getContactEmail()).isPresent()) {
            return Map.of("error", "User already exists with this email");
        }

        // 🔹 Generate random password
        String rawPassword = UUID.randomUUID().toString().substring(0, 8);

        // 🔹 Create User
        User user = new User();
        user.setEmail(savedClient.getContactEmail());
        user.setFullName(savedClient.getName());
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(Role.CLIENT_USER);
        user.setClient(savedClient);
        user.setPartner(null); // ensure only one relation
        user.setActive(true);

        userRepository.save(user);

        return Map.of(
            "message", "Client created successfully",
            "email", user.getEmail(),
            "password", rawPassword   // ⚠️ show once
        );
    }

    // 🔹 GET ALL
    public List<Map<String, Object>> getAllClients() {

        return clientRepository.findAll()
                .stream()
                .map(this::mapClient)
                .toList();
    }

    // 🔹 GET BY ID
    public Object getClientById(UUID id) {

        Optional<Client> optional = clientRepository.findById(id);

        if (optional.isEmpty()) {
            return Map.of("error", "Client not found");
        }

        return mapClient(optional.get());
    }

    // 🔹 UPDATE
    public Object updateClient(UUID id, Client updated) {

        Optional<Client> optional = clientRepository.findById(id);

        if (optional.isEmpty()) {
            return Map.of("error", "Client not found");
        }

        Client client = optional.get();

        if (updated.getName() != null)
            client.setName(updated.getName());
        Optional<User> userOptional = userRepository.findByClientId(id);
        if (userOptional.isPresent()) {
            User user = userOptional.get();
            user.setFullName(updated.getName());
            userRepository.save(user);
        }

        if (updated.getContactEmail() != null)
            client.setContactEmail(updated.getContactEmail());

        if (updated.getContactPhone() != null)
            client.setContactPhone(updated.getContactPhone());

        if (updated.getStatus() != null)
            client.setStatus(updated.getStatus());

        clientRepository.save(client);

        return mapClient(client);
    }
    
    public Map<String, Object> deleteClient(UUID clientId) {

        Client client = clientRepository.findById(clientId)
                .orElseThrow(() -> new RuntimeException("Client not found"));

        // Delete linked user first
        userRepository.findByClient(client)
                .ifPresent(userRepository::delete);

        clientRepository.delete(client);

        return Map.of(
                "message", "Client deleted successfully"
        );
    }
    
    public Map<String, String> blockClient(UUID id) {
        Optional<Client> optional = clientRepository.findById(id);
        
        if (optional.isEmpty()) {
            return Map.of("error", "Client not found");
        }
        
        Client client = optional.get();
        client.setStatus(Status.BLOCKED);
        clientRepository.save(client);
        
        return Map.of("message", "Client blocked successfully");
    }

    public Map<String, String> unblockClient(UUID id) {
        Optional<Client> optional = clientRepository.findById(id);
        
        if (optional.isEmpty()) {
            return Map.of("error", "Client not found");
        }
        
        Client client = optional.get();
        client.setStatus(Status.ACTIVE);
        clientRepository.save(client);
        
        return Map.of("message", "Client unblocked successfully");
    }
    //client/id/jobs
    public Object getClientsJob(UUID clientId) {
        Client client = clientRepository.findById(clientId)
            .orElseThrow(() -> new RuntimeException("Client not found"));
        
        List<Job> jobs = jobRepository.findByClient_Id(clientId);
        
        // Create client DTO
        ClientDTO clientDTO = new ClientDTO();
        clientDTO.setClient_id(client.getId());
        clientDTO.setName(client.getName());
        clientDTO.setStatus(client.getStatus().name());
        
        // Create job DTOs with client info
        List<JobWithClientDTO> jobDTOs = jobs.stream()
            .map(job -> {
                JobWithClientDTO jobDTO = new JobWithClientDTO();
                jobDTO.setId(job.getId());
                jobDTO.setTitle(job.getTitle());
                jobDTO.setDescription(job.getDescription());
                jobDTO.setVacancy(job.getVacancyCount());
                jobDTO.setStatus(job.getStatus().name());
                jobDTO.setClient(clientDTO);  // Set client info
                return jobDTO;
            }).collect(Collectors.toList());
        
        return Map.of(
            "clients", clientDTO,
            "createdJobs", jobDTOs
        );
    }

    // 🔥 Mapper (clean response)
    private Map<String, Object> mapClient(Client c) {

        Map<String, Object> map = new HashMap<>();
        map.put("id", c.getId());
        map.put("name", c.getName());
        map.put("contactEmail", c.getContactEmail());
        map.put("contactPhone", c.getContactPhone());
        map.put("status", c.getStatus());
        map.put("createdAt", c.getCreatedAt());

        return map;
    }
}