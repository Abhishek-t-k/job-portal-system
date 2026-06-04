package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.kiwisoft.jobportel1.Entity.ChatMessage;

import jakarta.transaction.Transactional;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {
    
    @Query("""
        SELECT m
        FROM ChatMessage m
        WHERE
        (m.senderEmail = :user1 AND m.receiverEmail = :user2)
        OR
        (m.senderEmail = :user2 AND m.receiverEmail = :user1)
        ORDER BY m.sentAt
    """)
    List<ChatMessage> findConversation(
            @Param("user1") String user1,
            @Param("user2") String user2
    );
    
    @Query("""
            SELECT m
            FROM ChatMessage m
            WHERE
            (m.senderEmail = :user1 AND m.receiverEmail = :user2)
            OR
            (m.senderEmail = :user2 AND m.receiverEmail = :user1)
            ORDER BY m.sentAt DESC
        """)
        Page<ChatMessage> findConversationPaged(
                @Param("user1") String user1,
                @Param("user2") String user2,
                Pageable pageable
        );
    
    @Query("""
        SELECT m
        FROM ChatMessage m
        WHERE
        m.senderEmail = :email
        OR
        m.receiverEmail = :email
        ORDER BY m.sentAt DESC
    """)
    List<ChatMessage> findLatestMessage(
            @Param("email") String email
    );
    
    // Add this method - finds unread messages from a specific sender to a specific receiver
    @Query("""
        SELECT m
        FROM ChatMessage m
        WHERE m.senderEmail = :sender 
        AND m.receiverEmail = :receiver 
        AND m.readStatus = false
        ORDER BY m.sentAt ASC
    """)
    List<ChatMessage> findUnreadMessages(
            @Param("sender") String sender,
            @Param("receiver") String receiver
    );
    
    // Add this method - count total unread messages for a user
    @Query("""
        SELECT COUNT(m)
        FROM ChatMessage m
        WHERE m.receiverEmail = :email 
        AND m.readStatus = false
    """)
    Long countUnreadMessages(@Param("email") String email);
    
    // Add this method - count unread messages between two specific users
    @Query("""
        SELECT COUNT(m)
        FROM ChatMessage m
        WHERE m.senderEmail = :sender 
        AND m.receiverEmail = :receiver 
        AND m.readStatus = false
    """)
    Long countUnreadMessagesBetween(
            @Param("sender") String sender,
            @Param("receiver") String receiver
    );
    
    // Optional: Mark multiple messages as read in batch
    @Query("""
        UPDATE ChatMessage m
        SET m.readStatus = true
        WHERE m.senderEmail = :sender 
        AND m.receiverEmail = :receiver 
        AND m.readStatus = false
    """)
    @Modifying
    @Transactional
    int markMessagesAsRead(
            @Param("sender") String sender,
            @Param("receiver") String receiver
    );
}