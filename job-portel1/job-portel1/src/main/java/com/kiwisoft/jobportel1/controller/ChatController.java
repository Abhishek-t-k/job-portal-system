package com.kiwisoft.jobportel1.controller;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import com.kiwisoft.jobportel1.Entity.ChatMessage;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.Status;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.ChatMessageRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.ChatUserDto;
import com.kiwisoft.jobportel1.dto.ReadReceipt;
import com.kiwisoft.jobportel1.dto.TypingIndicator;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.PageRequest;


import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Controller
@ResponseBody
@Slf4j
@RequiredArgsConstructor
public class ChatController {

	 private final SimpMessagingTemplate messagingTemplate;
	    private final ChatMessageRepository repository;
	    private final UserRepository userRepository;
	    private final PartnerRepository partnerRepository;

	    @MessageMapping("/chat.send")
	    public void sendMessage(ChatMessage message,Authentication auth) {

	    	 String authenticatedUser = auth.getName();
	    	    
	    	    // Validate sender matches authenticated user
	    	    if (!message.getSenderEmail().equals(authenticatedUser)) {
	    	        log.warn("Security: User {} tried to send as {}", authenticatedUser, message.getSenderEmail());
	    	        throw new IllegalArgumentException("Invalid sender");
	    	    }
	    	    
	    	    // Validate receiver exists and is not blocked
	    	     userRepository.findByEmail(message.getReceiverEmail())
	    	        .orElseThrow(() -> new IllegalArgumentException("Receiver not found"));
	    	    
	    	    User sender = userRepository.findByEmail(message.getSenderEmail())
	    	        .orElseThrow(() -> new IllegalArgumentException("Sender not found"));
	    	    
	    	    // Check if partner is blocked
	    	    if (sender.getRole() == Role.PARTNER_USER) {
	    	        Partner partner = partnerRepository.findByContactEmail(sender.getEmail())
	    	            .orElseThrow();
	    	        if (partner.getStatus() == Status.BLOCKED) {
	    	            throw new IllegalStateException("Partner is blocked");
	    	        }
	    	    }
	    	    
	    	    message.setSentAt(LocalDateTime.now());
	    	    message.setReadStatus(false);
	    	    repository.save(message);

	        // send only to receiver
	        messagingTemplate.convertAndSendToUser(
	                message.getReceiverEmail(),
	                "/queue/messages",
	                message
	        );

	        // send back to sender
	        messagingTemplate.convertAndSendToUser(
	                message.getSenderEmail(),
	                "/queue/messages",
	                message
	        );
	        log.info("Message sent from {} to {}", message.getSenderEmail(), message.getReceiverEmail());
	    }

	    @GetMapping("/messages")
	    public Page<ChatMessage> getHistory(
	        @RequestParam String sender,
	        @RequestParam String receiver,
	        @RequestParam(defaultValue = "0") int page,
	        @RequestParam(defaultValue = "50") int size,
	        Authentication auth
	    ) {
	        // Validate user can access these messages
	        String email = auth.getName();
	        if (!email.equals(sender) && !email.equals(receiver)) {
	            throw new AccessDeniedException("Cannot access others' messages");
	        }
	        
	        Pageable pageable = PageRequest.of(page, size, Sort.by("sentAt").descending());
	        return repository.findConversationPaged(sender, receiver, pageable);
	    }
	    
	    @PostMapping("/messages/mark-read")
	    public ResponseEntity<?> markMessagesAsRead(
	            @RequestBody Map<String, String> request,
	            Authentication auth) {
	        
	        String authenticatedUser = auth.getName();
	        String sender = request.get("sender");
	        String receiver = request.get("receiver");
	        
	        // Validate user can mark these messages as read
	        if (!authenticatedUser.equals(receiver)) {
	            return ResponseEntity.status(403).body("Cannot mark others' messages as read");
	        }
	        
	        List<ChatMessage> unreadMessages = repository.findUnreadMessages(sender, receiver);
	        unreadMessages.forEach(msg -> {
	            msg.setReadStatus(true);
	            repository.save(msg);
	        });
	        
	        return ResponseEntity.ok(Map.of("count", unreadMessages.size()));
	    }
	    
	    @GetMapping("/messages/unread/count")
	    public ResponseEntity<?> getUnreadCount(Authentication auth) {
	        String authenticatedUser = auth.getName();
	        Long count = repository.countUnreadMessages(authenticatedUser);
	        
	        return ResponseEntity.ok(Map.of("count", count));
	    }
	    @GetMapping("/chat/users")
	    public ResponseEntity<?> getChatUsers(Authentication auth) {
	        User currentUser = userRepository
	                .findByEmail(auth.getName())
	                .orElseThrow();

	        List<ChatUserDto> result = new ArrayList<>();

	        // ==========================
	        // ADMIN
	        // ==========================
	        if (currentUser.getRole() == Role.ADMIN || currentUser.getRole() == Role.SUPER_ADMIN) {
	            List<Partner> partners = partnerRepository.findByStatusNot(Status.BLOCKED);

	            for (Partner partner : partners) {
	                List<ChatMessage> latestMessages = repository.findLatestMessage(partner.getContactEmail());
	                ChatMessage lastMessage = latestMessages.isEmpty() ? null : latestMessages.get(0);

	                result.add(
	                    new ChatUserDto(
	                        partner.getId(),  // UUID
	                        partner.getName(),
	                        partner.getContactEmail(),
	                        lastMessage != null ? lastMessage.getContent() : "",
	                        lastMessage != null ? lastMessage.getSentAt() : null,
	                        false
	                    )
	                );
	            }

	            result.sort(Comparator.comparing(
	                ChatUserDto::getLastMessageTime,
	                Comparator.nullsLast(Comparator.reverseOrder())
	            ));

	            return ResponseEntity.ok(result);
	        }

	        // ==========================
	        // PARTNER
	        // ==========================
	        if (currentUser.getRole() == Role.PARTNER_USER) {
	            // Get all admin users - use findAll() and filter in Java
	            List<User> allUsers = userRepository.findAll();
	            List<User> admins = new ArrayList<>();
	            
	            for (User user : allUsers) {
	                if (user.getRole() == Role.ADMIN || user.getRole() == Role.SUPER_ADMIN) {
	                    admins.add(user);
	                }
	            }
	            
	            // If no admins found, return empty list
	            if (admins.isEmpty()) {
	                return ResponseEntity.ok(result);
	            }
	            
	            for (User admin : admins) {
	                List<ChatMessage> latestMessages = repository.findLatestMessage(admin.getEmail());
	                ChatMessage lastMessage = latestMessages.isEmpty() ? null : latestMessages.get(0);

	                result.add(
	                    new ChatUserDto(
	                        admin.getId(),  // UUID
	                        admin.getFullName(),
	                        admin.getEmail(),
	                        lastMessage != null ? lastMessage.getContent() : "",
	                        lastMessage != null ? lastMessage.getSentAt() : null,
	                        false
	                    )
	                );
	            }
	            
	            result.sort(Comparator.comparing(
	                ChatUserDto::getLastMessageTime,
	                Comparator.nullsLast(Comparator.reverseOrder())
	            ));
	            
	            return ResponseEntity.ok(result);
	        }

	        return ResponseEntity.ok(List.of());
	    }
	    
	    @MessageMapping("/chat.read")
	    public void markAsRead(@Payload ReadReceipt receipt, Authentication auth) {
	        List<ChatMessage> unreadMessages = repository.findUnreadMessages(
	            receipt.getSenderEmail(),
	            auth.getName()
	        );
	        
	        unreadMessages.forEach(msg -> {
	            msg.setReadStatus(true);
	            repository.save(msg);
	        });
	        
	        // Notify sender that messages were read
	        messagingTemplate.convertAndSendToUser(
	            receipt.getSenderEmail(),
	            "/queue/read",
	            new ReadReceipt(auth.getName(), LocalDateTime.now())
	        );
	    }
	    
	    @MessageMapping("/chat.typing")
	    public void typingIndicator(@Payload TypingIndicator typing, Authentication auth) {
	        messagingTemplate.convertAndSendToUser(
	            typing.getReceiverEmail(),
	            "/queue/typing",
	            new TypingIndicator(auth.getName(), typing.isTyping())
	        );
	    }
}
