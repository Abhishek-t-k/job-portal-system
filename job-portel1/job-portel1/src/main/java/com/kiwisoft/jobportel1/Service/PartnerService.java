package com.kiwisoft.jobportel1.Service;

import java.util.*;

import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Client;
import com.kiwisoft.jobportel1.Entity.JobPartner;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.Status;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.ClientRepository;
import com.kiwisoft.jobportel1.Repository.JobPartnerRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.PartnerDTO;
import com.kiwisoft.jobportel1.security.JwtUtil;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class PartnerService {

    private final PartnerRepository partnerRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JobPartnerRepository jobPartnerRepository;
    private final ClientRepository clientRepository;
    private final JwtUtil jwtUtil;
    // 🔹 CREATE
    public Map<String, Object> createPartner(Partner partner) {

        // Validation
        if (partner.getName() == null || partner.getName().isEmpty()) {
            return Map.of("error", "Partner name is required");
        }

        if (partner.getContactEmail() == null || partner.getContactEmail().isEmpty()) {
            return Map.of("error", "Partner email is required");
        }

        // Check if partner already exists
        if (partnerRepository.findByContactEmail(partner.getContactEmail()).isPresent()) {
            return Map.of("error", "Partner already exists with this email");
        }

        // Check if user already exists with this email
        if (userRepository.findByEmail(partner.getContactEmail()).isPresent()) {
            return Map.of("error", "User already exists with this email");
        }

        // Save Partner
        Partner savedPartner = partnerRepository.save(partner);

        // Generate random password
        String rawPassword = UUID.randomUUID().toString().substring(0, 8);

        // Create User for the Partner
        User user = new User();
        user.setEmail(savedPartner.getContactEmail());
        user.setFullName(savedPartner.getName());
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(Role.PARTNER_USER); // ✅ Explicitly set as PARTNER_USER
        user.setPartner(savedPartner);
        user.setClient(null); // Make sure client is null
        user.setActive(true);

        User savedUser = userRepository.save(user);

        // Verify the role was saved correctly
        System.out.println("Created user: " + savedUser.getEmail() + " with role: " + savedUser.getRole());

        return Map.of(
            "message", "Partner created successfully. User account created.",
            "partnerId", savedPartner.getId(),
            "userId", savedUser.getId(),
            "email", savedUser.getEmail(),
            "password", rawPassword,
            "role", savedUser.getRole().toString()
        );
    }
    //All
    public List<Map<String, Object>> getAllPartners() {
        return partnerRepository.findAll()
                .stream()
                .map(this::mapPartner)
                .toList();
    }

    // 🔹 GET BY ID
    public Object getPartnerById(UUID id) {

        Optional<Partner> optional = partnerRepository.findById(id);

        if (optional.isEmpty()) {
            return Map.of("error", "Partner not found");
        }

        return mapPartner(optional.get());
    }

    // 🔹 UPDATE
    public Object updatePartner(UUID id, Partner updated) {

        Optional<Partner> optional = partnerRepository.findById(id);

        if (optional.isEmpty()) {
            return Map.of("error", "Partner not found");
        }

        Partner partner = optional.get();

        if (updated.getName() != null)
            partner.setName(updated.getName());
        Optional<User> userOptional = userRepository.findByPartnerId(id);
        if (userOptional.isPresent()) {
            User user = userOptional.get();
            user.setFullName(updated.getName());
            userRepository.save(user);
        }
        if (updated.getContactEmail() != null)
            partner.setContactEmail(updated.getContactEmail());

        if (updated.getContactPhone() != null)
            partner.setContactPhone(updated.getContactPhone());

        if (updated.getStatus() != null)
            partner.setStatus(updated.getStatus());

        partnerRepository.save(partner);

        return Map.of("message", "Partner updated successfully");
    }

    public Map<String,Object> deletePartner(UUID partnerId){
    	Partner partner=partnerRepository.findById(partnerId)
    			.orElseThrow(()->new RuntimeException("partner not found"));
    	
    	userRepository.findByPartner(partner)
    	.ifPresent(userRepository::delete);
    	
    	partnerRepository.delete(partner);
    	
    	return Map.of(
    			"Message","Partner delete successfully"
    			);
    }
    //block
    public Map<String, String> blockPartner(UUID id) {

        Optional<Partner> optional = partnerRepository.findById(id);

        if (optional.isEmpty()) {
            return Map.of("error", "Partner not found");
        }

        Partner partner = optional.get();
        partner.setStatus(Status.BLOCKED);

        partnerRepository.save(partner);

        return Map.of("message", "Partner blocked successfully");
    }
    
    public Map<String, String> unblockPartner(UUID id) {
        Optional<Partner> optional = partnerRepository.findById(id);
        
        if (optional.isEmpty()) {
            return Map.of("error", "Partner not found");
        }
        
        Partner partner = optional.get();
        partner.setStatus(Status.ACTIVE);
        partnerRepository.save(partner);
        
        return Map.of("message", "Partner unblocked successfully");
    }
    
    //analytics
    public String analytics() {
    	return "analytics";
    }
    
    //job assign to partners
    public Object getPartnersJob(UUID partnerId) {
    	Partner partner=partnerRepository.findById(partnerId).orElseThrow(()->new RuntimeException("Partner id not found"));
    	 PartnerDTO dto=new PartnerDTO();
         dto.setPartner_id(partner.getId());
         dto.setName(partner.getName());
         dto.setStatus(partner.getStatus().name());
    	List<JobPartner> jobpartner=jobPartnerRepository.findByPartner_id(partnerId);
    	List<Map<String,Object>> jobs = jobpartner.stream()
    			.map(jp->{
    				Map<String, Object> map=new HashMap<String, Object>();
    				map.put("id", jp.getJob().getId());
    				map.put("title", jp.getJob().getTitle());
    				map.put("description", jp.getJob().getDescription());
    				map.put("vacancy", jp.getJob().getVacancyCount());
    				
    				return map;
    			}).toList();
    	return Map.of(
    			"partners",partner,
    			"AssignedJob",jobs
    			);	
    }
    
    
    public User switchRoleByPartnerId(UUID partnerId) {

        Partner partner = partnerRepository.findById(partnerId)
                .orElseThrow(() -> new RuntimeException("Partner not found"));

        User user = userRepository.findByPartner(partner)
                .orElseThrow(() -> new RuntimeException("User not linked to partner"));

        if (!Role.PARTNER_USER.equals(user.getRole())) {
            throw new RuntimeException("User is not a partner");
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
        user.setPartner(partner); // 🔥 IMPORTANT (clean switch)
        user.setRole(Role.CLIENT_USER);

        return userRepository.save(user);
    }
    

    // Admin gives permission to partner to switch roles
    @Transactional
    public Map<String, Object> grantSwitchPermission(UUID id) {
        Partner partner = partnerRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Partner not found"));
        
        // Enable switch permission
        partner.setCanSwitchRole(true);
        partnerRepository.save(partner);
        
        return Map.of(
            "success", true,
            "message", "Partner can now switch between Partner and Client roles",
            "canSwitchRole", true
        );
    }
    
    // Admin revokes permission from partner
    @Transactional
    public Map<String, Object> revokeSwitchPermission(UUID id) {
        Partner partner = partnerRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Partner not found"));
        
        partner.setCanSwitchRole(false);
        partnerRepository.save(partner);
        
        return Map.of(
            "success", true,
            "message", "Partner can no longer switch roles",
            "canSwitchRole", false
        );
    }
    
    // Admin makes partner a client (gives permission)
    @Transactional
    public Map<String, Object> makeClient(UUID id) {
        Partner partner = partnerRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Partner not found"));
        
        // Set as client AND give switch permission
        partner.setClient(true);
        partner.setCanSwitchRole(true);
        partnerRepository.save(partner);
        
        // Update associated user's role if exists
        Optional<User> userOpt = userRepository.findByEmail(partner.getContactEmail());
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            user.setRole(Role.PARTNER_USER); // Set as partner user initially
            user.setPartner(partner);
            userRepository.save(user);
        }
        
        return Map.of(
            "success", true,
            "message", "Partner can now switch between roles",
            "isClient", true,
            "canSwitchRole", true
        );
    }
    
 // Partner switches their own role (only if they have permission)
 // Partner switches their own role (only if they have permission)
    @Transactional
    public Map<String, Object> switchOwnRole(UUID id, Authentication authentication) {
        String email = authentication.getName();
        User currentUser = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        Partner partner = partnerRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Partner not found"));
        
        // Check if this partner belongs to the current user
        boolean isOwner = currentUser.getPartner() != null && 
                          currentUser.getPartner().getId().equals(id);
        
        if (!isOwner) {
            return Map.of("error", "You don't own this partner account");
        }
        
        // Check if partner has permission to switch roles
        if (!partner.isCanSwitchRole()) {
            return Map.of("error", "You don't have permission to switch roles. Contact admin.");
        }
        
        // Check current role and perform appropriate actions
        boolean isCurrentlyPartner = currentUser.getRole() == Role.PARTNER_USER;
        String newRole = isCurrentlyPartner ? "CLIENT_USER" : "PARTNER_USER";
        
        if (isCurrentlyPartner) {
            // 🔥 SWITCHING FROM PARTNER TO CLIENT
            // Create or update client record
            Client client = clientRepository.findByContactEmail(partner.getContactEmail())
                .orElseGet(() -> {
                    Client newClient = new Client();
                    newClient.setName(partner.getName());
                    newClient.setContactEmail(partner.getContactEmail());
                    newClient.setContactPhone(partner.getContactPhone());
                    newClient.setStatus(Status.ACTIVE);
                     // Link back to partner
                    return clientRepository.save(newClient);
                });
            
            // Update existing client with latest partner info
            client.setName(partner.getName());
            client.setContactEmail(partner.getContactEmail());
            client.setContactPhone(partner.getContactPhone());
            client.setStatus(Status.ACTIVE);
            client = clientRepository.save(client);
            
            // Update user to client
            currentUser.setClient(client);
            currentUser.setPartner(partner);
            
        } else {
            // 🔥 SWITCHING FROM CLIENT TO PARTNER
            // Keep client record but mark as inactive or keep as is
            if (currentUser.getClient() != null) {
                Client client = currentUser.getClient();
                client.setStatus(Status.INACTIVE); // Keep active for history
                clientRepository.save(client);
            }
            
            // Update user to partner
            currentUser.setPartner(partner);
            // Keep client reference for history
        }
        
        // Update user role
        currentUser.setRole(Role.valueOf(newRole));
        User savedUser = userRepository.save(currentUser);
        
        // Generate new JWT token
        String newToken = jwtUtil.generateAccessToken(savedUser);
        
        return Map.of(
            "success", true,
            "message", isCurrentlyPartner ? 
                       "Switched to Client mode. Client profile created/updated." : 
                       "Switched to Partner mode",
            "newToken", newToken,
            "newRole", newRole,
            "isClient", !isCurrentlyPartner
        );
    }

    // 🔥 Mapper (clean response)
    private Map<String, Object> mapPartner(Partner p) {

        Map<String, Object> map = new HashMap<>();
        map.put("id", p.getId());
        map.put("name", p.getName());
        map.put("contactEmail", p.getContactEmail());
        map.put("contactPhone", p.getContactPhone());
        map.put("status", p.getStatus());
        map.put("isClient", p.isClient());
        map.put("canSwitchRole", p.isCanSwitchRole());

        return map;
    }
}