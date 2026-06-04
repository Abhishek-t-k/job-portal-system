package com.kiwisoft.jobportel1.Entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Data
@Table(name = "candidates")
public class Candidate {
		@Id
	    @GeneratedValue
	    private UUID id;

		private String passportNumber;
		private String passportHash;
		private String phoneNormalized;
		private String email;
		private String fullName;
		private LocalDate dob;
		private String nationality;

		private LocalDateTime createdAt;
		private LocalDateTime updatedAt;
		
		@PrePersist
		public void onCreate() {
		    createdAt = LocalDateTime.now();
		    updatedAt = LocalDateTime.now();
		}

		@PreUpdate
		public void onUpdate() {
		    updatedAt = LocalDateTime.now();
		}
		
	    @Enumerated(EnumType.STRING)
	    private Status status = Status.ACTIVE;
	    
	    @ManyToOne
	    @JoinColumn(name = "created_by_partner_id")
	    private Partner createdByPartner;
	    
	    @ManyToOne
	    @JoinColumn(name = "created_by_user_id")
	    private User createdByUser;
}
