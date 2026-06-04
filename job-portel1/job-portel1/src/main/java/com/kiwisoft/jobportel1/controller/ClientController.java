package com.kiwisoft.jobportel1.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Service.ClientService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/clients")
public class ClientController {

    private final ClientService clientService;

    // 🔹 GET /clients
    @GetMapping
    public ResponseEntity<?> getAll() {
        return ResponseEntity.ok(clientService.getAllClients());
    }

    // 🔹 POST /clients
    @PostMapping
    public ResponseEntity<?> create(@RequestBody Client client) {
        return ResponseEntity.ok(clientService.createClient(client));
    }

    // 🔹 GET /clients/{id}
    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.getClientById(id));
    }

    // 🔹 PUT /clients/{id}
    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable UUID id,
                                    @RequestBody Client client) {
        return ResponseEntity.ok(clientService.updateClient(id, client));
    }
    
    @DeleteMapping("/{clientId}")
    public ResponseEntity<?> deleteClient(@PathVariable UUID clientId) {
        return ResponseEntity.ok(clientService.deleteClient(clientId));
    }
    
 // Block Client
    @PutMapping("/{id}/block")
    public ResponseEntity<?> blockClient(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.blockClient(id));
    }

    // Unblock Client
    @PutMapping("/{id}/unblock")
    public ResponseEntity<?> unblockClient(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.unblockClient(id));
    }
    // id/jobs
    @GetMapping("/{id}/jobs")
    public ResponseEntity<?> getClientsJob(@PathVariable UUID id){
    	return ResponseEntity.ok(clientService.getClientsJob(id));
    }
    
}