package com.kiwisoft.jobportel1.Service;

import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;


import com.kiwisoft.jobportel1.Entity.Candidate;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.Status;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.CandidateRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class CandidateService {
	private final CandidateRepository candidateRepository;
	private final UserRepository userRepository;
	private final PartnerRepository partnerRepository;
	
	 // =========================
    // 🔐 GET CURRENT USER
    // =========================
    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }
    
    //pasportHash
    public String hashPassport(String passportNumber) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(passportNumber.getBytes());

            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                hexString.append(String.format("%02x", b));
            }

            return hexString.toString();

        } catch (Exception e) {
            throw new RuntimeException("Error hashing passport");
        }
    }
    
	//create
    public Map<String, String> createCandidate(Map<String, Object> request) {
        try {
            User user = getCurrentUser();

            // role check
            if (user.getRole() != Role.PARTNER_USER && user.getRole() != Role.ADMIN) {
                return Map.of("error", "Only admin and partner can create candidates");
            }

            String email = (String) request.get("email");
            
            // Check if candidate already exists
            List<Candidate> existingCandidates = candidateRepository.findByEmail(email);
            if (!existingCandidates.isEmpty()) {
                return Map.of("error", "Candidate already exists with this email");
            }

            Candidate c = new Candidate();

            // creator logic
            Partner assignedPartner = null;
            
            if (user.getRole() == Role.PARTNER_USER) {
                if (user.getPartner() == null) {
                    return Map.of("error", "Partner not linked");
                }
                assignedPartner = user.getPartner();
                c.setCreatedByPartner(assignedPartner);

            } else if (user.getRole() == Role.ADMIN) {
                if (request.get("partnerId") == null) {
                    return Map.of("error", "partnerId is required for admin");
                }
                UUID partnerId = UUID.fromString(request.get("partnerId").toString());
                assignedPartner = partnerRepository.findById(partnerId)
                        .orElseThrow(() -> new RuntimeException("Partner not found"));
                c.setCreatedByPartner(assignedPartner);
                c.setCreatedByUser(user);
            }

            // basic fields
            String fullName = (String) request.get("fullName");
            String phone = (String) request.get("phone");
            String nationality = (String) request.get("nationality");
            
            c.setEmail(email);
            c.setFullName(fullName);
            c.setPhoneNormalized(phone);
            c.setNationality(nationality);
            c.setCreatedByUser(user);
            
            String passportNumber = (String) request.get("passportNumber");
            if (passportNumber != null && !passportNumber.isEmpty()) {
                c.setPassportNumber(passportNumber);
                c.setPassportHash(hashPassport(passportNumber));
            }
            
            if (request.get("dob") != null) {
                c.setDob(LocalDate.parse(request.get("dob").toString()));
            }

            c.setStatus(Status.ACTIVE);
            
            // Save candidate only - NO USER CREATION
            Candidate savedCandidate = candidateRepository.save(c);
            
            return Map.of(
                "message", "Candidate created successfully",
                "candidateId", savedCandidate.getId().toString(),
                "email", email
            );
            
        } catch (Exception e) {
            e.printStackTrace();
            return Map.of("error", "Failed to create candidate: " + e.getMessage());
        }
    }
    
    //delete
    public Map<String,Object> delete(UUID candidateId){
    	Candidate candidate=candidateRepository.findById(candidateId)
    			.orElseThrow(()->new RuntimeException("candidate not found"));
    	candidateRepository.delete(candidate);
    	return Map.of(
    			"message","Candidate delete successfully"
    			);
    }
    
    //get candidate
    public List<Candidate> getCandidates(Map<String,Object> request) {

    	 String email = (String) request.get("email");
    	    String phone = (String) request.get("phone");

    	    if (email != null) {
    	        return candidateRepository.findByEmail(email);
    	    }

    	    if (phone != null) {
    	        return candidateRepository.findByPhoneNormalized(phone);
    	    }

        return candidateRepository.findAll();
    }
    
    //get by id
    public Candidate getCandidate(UUID id) {
        return candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));
    }
    
    //update
    public Map<String, String> updateCandidate(UUID id, Map<String, Object> request) {

        Candidate c = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));

        if (request.get("fullName") != null)
            c.setFullName((String) request.get("fullName"));

        if (request.get("phone") != null)
            c.setPhoneNormalized((String) request.get("phone"));

        candidateRepository.save(c);

        return Map.of("message", "Candidate updated");
    }
    
   
    
    public Object getDocuments(UUID id) {

	    Candidate candidate = candidateRepository.findById(id)
	            .orElseThrow(() -> new RuntimeException("Candidate not found"));

	    return Map.of(
	            "candidateId", candidate
	    );
	}
    
    
public Map<String, String> blockCandidate(UUID id) {
        
        User currentUser = getCurrentUser();
        
        Candidate candidate = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));
        
        // Check permissions - Only Admin or Partner who owns the candidate can block
        if (currentUser.getRole() == Role.PARTNER_USER) {
            if (candidate.getCreatedByPartner() == null || 
                !candidate.getCreatedByPartner().getId().equals(currentUser.getPartner().getId())) {
                return Map.of("error", "Access denied: You can only block candidates belonging to your partner");
            }
        } else if (currentUser.getRole() != Role.ADMIN && currentUser.getRole() != Role.SUPER_ADMIN) {
            return Map.of("error", "Access denied: Only admin and partner can block candidates");
        }
        
        // Check if already blocked
        if (candidate.getStatus() == Status.BLOCKED) {
            return Map.of("error", "Candidate is already blocked");
        }
        
        candidate.setStatus(Status.BLOCKED);
        candidateRepository.save(candidate);
        
        // Also block the associated user account if exists
        Optional<User> candidateUser = userRepository.findByEmail(candidate.getEmail());
        if (candidateUser.isPresent()) {
            User user = candidateUser.get();
            user.setActive(false);
            userRepository.save(user);
        }
        
        return Map.of("message", "Candidate blocked successfully");
    }

public Map<String, String> unblockCandidate(UUID id) {
        
        User currentUser = getCurrentUser();
        
        Candidate candidate = candidateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));
        
        // Check permissions - Only Admin or Partner who owns the candidate can unblock
        if (currentUser.getRole() == Role.PARTNER_USER) {
            if (candidate.getCreatedByPartner() == null || 
                !candidate.getCreatedByPartner().getId().equals(currentUser.getPartner().getId())) {
                return Map.of("error", "Access denied: You can only unblock candidates belonging to your partner");
            }
        } else if (currentUser.getRole() != Role.ADMIN && currentUser.getRole() != Role.SUPER_ADMIN) {
            return Map.of("error", "Access denied: Only admin and partner can unblock candidates");
        }
        
        // Check if already active
        if (candidate.getStatus() == Status.ACTIVE) {
            return Map.of("error", "Candidate is already active");
        }
        
        candidate.setStatus(Status.ACTIVE);
        candidateRepository.save(candidate);
        
        // Also unblock the associated user account if exists
        Optional<User> candidateUser = userRepository.findByEmail(candidate.getEmail());
        if (candidateUser.isPresent()) {
            User user = candidateUser.get();
            user.setActive(true);
            userRepository.save(user);
        }
        
        return Map.of("message", "Candidate unblocked successfully");
    }


    public Map<String, String> assignCandidate(UUID candidateId, UUID partnerId) {

        User user = getCurrentUser(); // 🔥 important

        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));

        Partner newPartner = partnerRepository.findById(partnerId)
                .orElseThrow(() -> new RuntimeException("Partner not found"));

        // 🔴 PARTNER restriction
        if (user.getRole() == Role.PARTNER_USER) {

            // partner can only modify their own candidate
            if (candidate.getCreatedByPartner() == null ||
                !candidate.getCreatedByPartner().getId().equals(user.getPartner().getId())) {

                throw new RuntimeException("Access denied");
            }
        }

        // 🔴 ADMIN allowed
        else if (user.getRole() == Role.ADMIN || user.getRole() == Role.SUPER_ADMIN) {
            // allowed ✔
        }

        // 🔴 others blocked
        else {
            throw new RuntimeException("Access denied");
        }

        // 🔥 assign new partner
        candidate.setCreatedByPartner(newPartner);

        candidateRepository.save(candidate);

        return Map.of("message", "Candidate assigned successfully");
    }
    
    public Object checkDuplicate(String email, String phone, String passportNumber) {

        List<Candidate> result = new ArrayList<>();

        if (email != null) {
            result.addAll(candidateRepository.findByEmail(email));
        }

        if (phone != null) {
            result.addAll(candidateRepository.findByPhoneNormalized(phone));
        }

        if (passportNumber != null) {
            result.addAll(candidateRepository.findByPassportNumber(passportNumber));
        }

        return result;
    }
}
