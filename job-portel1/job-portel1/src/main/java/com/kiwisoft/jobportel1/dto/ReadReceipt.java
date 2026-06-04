package com.kiwisoft.jobportel1.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReadReceipt {
    
    private String senderEmail;      // The person who sent the original message
    private String receiverEmail;    // The person who read the message
    private LocalDateTime readAt;    // When it was read
    private String messageId;        // Optional: specific message ID
    
    public ReadReceipt(String senderEmail, LocalDateTime readAt) {
        this.senderEmail = senderEmail;
        this.readAt = readAt;
    }
}