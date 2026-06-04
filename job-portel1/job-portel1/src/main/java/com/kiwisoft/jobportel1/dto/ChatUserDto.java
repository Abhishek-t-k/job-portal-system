package com.kiwisoft.jobportel1.dto;

import java.time.LocalDateTime;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class ChatUserDto {

	private UUID id;
    private String name;
    private String contactEmail;
    private String lastMessage;
    private LocalDateTime lastMessageTime;
    private boolean blocked;
}
