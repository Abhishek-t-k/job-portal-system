package com.kiwisoft.jobportel1.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class TypingIndicator {
    
    private String userEmail;    // Who is typing
    private String receiverEmail; // Who should see the indicator
    private boolean isTyping;     // Started or stopped typing
    
    public TypingIndicator(String userEmail, boolean isTyping) {
        this.userEmail = userEmail;
        this.isTyping = isTyping;
    }
}