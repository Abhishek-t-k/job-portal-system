package com.kiwisoft.jobportel1.Entity;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import lombok.Data;

@Entity
@Data
public class ChatMessage {

	 @Id
	    @GeneratedValue(strategy = GenerationType.UUID)
	    private UUID id;

	    private String senderEmail;

	    private String receiverEmail;

	    private String content;

	    private LocalDateTime sentAt;

	    private Boolean readStatus = false; 
}
