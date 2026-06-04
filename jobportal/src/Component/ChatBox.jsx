import { useEffect, useState, useRef } from "react";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import api from "../apis/api";
import { useAuth } from "../Context/AuthContext";

let stompClient = null;

function ChatBox({ partner, onUnreadCountUpdate }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const messageMapRef = useRef(new Map()); // Track messages by temporary ID and server ID
  const pendingMessagesRef = useRef(new Map()); // Track pending messages

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Connect to WebSocket
  useEffect(() => {
    if (!user) return;
    connectSocket();
    return () => {
      if (stompClient) {
        stompClient.deactivate();
      }
    };
  }, [user]);

  // Load messages when partner changes
  useEffect(() => {
    if (user && partner) {
      loadHistory();
      // Clear message map when changing partners
      messageMapRef.current.clear();
      pendingMessagesRef.current.clear();
    }
    setReplyTo(null);
  }, [partner]);

  const connectSocket = () => {
    if (stompClient && stompClient.active) {
      console.log("WebSocket already connected");
      return;
    }

    const socket = new SockJS("http://localhost:8080/chat");
    stompClient = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 5000,
      debug: (str) => {
        console.log("STOMP Debug:", str);
      },
      onConnect: () => {
        console.log("✅ WebSocket Connected successfully");
        setIsConnected(true);
        
        // Subscribe to user's personal queue for messages
        stompClient.subscribe("/user/queue/messages", (message) => {
          try {
            const serverMessage = JSON.parse(message.body);
            console.log("📩 Received message from server:", serverMessage);
            
            // Check if this message is for the current conversation
            if (partner && partner.contactEmail) {
              const isForCurrentChat = 
                (serverMessage.senderEmail === partner.contactEmail && serverMessage.receiverEmail === user.email) ||
                (serverMessage.senderEmail === user.email && serverMessage.receiverEmail === partner.contactEmail);
              
              if (isForCurrentChat) {
                // Check if we already have this message (by server ID)
                if (messageMapRef.current.has(serverMessage.id)) {
                  console.log("Message already exists, skipping duplicate");
                  return;
                }
                
                console.log("Adding new message from server to chat");
                
                // Add the message to state
                setMessages(prevMessages => {
                  // Remove any pending temp message that matches this content
                  const filteredMessages = prevMessages.filter(msg => {
                    // If this is a temp message that matches the server message, remove it
                    if (msg.isTemp && 
                        msg.senderEmail === serverMessage.senderEmail && 
                        msg.content === serverMessage.content) {
                      console.log("Replacing temp message with server message");
                      return false;
                    }
                    return true;
                  });
                  
                  // Add the server message
                  const newMessages = [...filteredMessages, serverMessage];
                  // Sort by timestamp
                  newMessages.sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
                  
                  return newMessages;
                });
                
                // Store message ID to prevent duplicates
                messageMapRef.current.set(serverMessage.id, serverMessage);
                
                // If message is from partner and chat is not focused, update unread count
                if (serverMessage.senderEmail === partner.contactEmail && !document.hasFocus()) {
                  if (partner.id) {
                    updateUnreadCount(partner.id, true);
                    
                    // Dispatch notification
                    window.dispatchEvent(new CustomEvent('newMessage', {
                      detail: {
                        senderName: partner.name,
                        content: serverMessage.content,
                        senderEmail: serverMessage.senderEmail
                      }
                    }));
                  }
                }
                
                // Scroll to bottom after adding message
                setTimeout(scrollToBottom, 100);
              }
            }
          } catch (error) {
            console.error("Error processing real-time message:", error);
          }
        });
        
        // Subscribe to read receipts
        stompClient.subscribe("/user/queue/read", (message) => {
          try {
            const receipt = JSON.parse(message.body);
            console.log("✓ Read receipt received:", receipt);
            
            setMessages(prev => prev.map(msg => 
              msg.senderEmail === receipt.senderEmail && 
              msg.receiverEmail === user.email
                ? { ...msg, readStatus: true }
                : msg
            ));
          } catch (error) {
            console.error("Error processing read receipt:", error);
          }
        });
        
        // Subscribe to typing indicators
        stompClient.subscribe("/user/queue/typing", (message) => {
          try {
            const typing = JSON.parse(message.body);
            
            if (typing.userEmail === partner?.contactEmail) {
              setTypingUsers(prev => ({
                ...prev,
                [typing.userEmail]: typing.typing
              }));
              
              // Auto-clear typing indicator after 2 seconds
              setTimeout(() => {
                setTypingUsers(prev => ({
                  ...prev,
                  [typing.userEmail]: false
                }));
              }, 2000);
            }
          } catch (error) {
            console.error("Error processing typing indicator:", error);
          }
        });
        
        console.log("WebSocket connection established and listening for messages");
      },
      onDisconnect: () => {
        console.log("❌ WebSocket Disconnected");
        setIsConnected(false);
      },
      onStompError: (frame) => {
        console.error("STOMP Error:", frame);
      }
    });
    
    stompClient.activate();
  };

  const updateUnreadCount = (partnerId, increment) => {
    if (!partnerId || partnerId === 'undefined' || partnerId === 'null') {
      return;
    }
    
    const partnerIdStr = String(partnerId);
    const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
    
    if (increment) {
      storedCounts[partnerIdStr] = (storedCounts[partnerIdStr] || 0) + 1;
    } else {
      delete storedCounts[partnerIdStr];
    }
    
    localStorage.setItem('chatUnreadCounts', JSON.stringify(storedCounts));
    
    if (onUnreadCountUpdate) {
      onUnreadCountUpdate(partnerIdStr, increment);
    }
    window.dispatchEvent(new Event('storage'));
  };

  const loadHistory = async () => {
    if (!partner) return;
    
    setIsLoading(true);
    try {
      console.log("Loading conversation history between:", user.email, "and", partner.contactEmail);
      const res = await api.get(`/messages`, {
        params: {
          sender: user.email,
          receiver: partner.contactEmail,
          page: 0,
          size: 50
        }
      });
      
      let historyMessages = [];
      if (res.data && res.data.content && Array.isArray(res.data.content)) {
        historyMessages = res.data.content.reverse();
      } else if (res.data && Array.isArray(res.data)) {
        historyMessages = res.data;
      }
      
      console.log("📜 Loaded", historyMessages.length, "history messages");
      
      // Store all message IDs in the map
      historyMessages.forEach(msg => {
        if (msg.id) {
          messageMapRef.current.set(msg.id, msg);
        }
      });
      
      setMessages(historyMessages);
      
    } catch (err) {
      console.error("Error loading messages:", err);
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const markMessagesAsRead = async () => {
    if (!partner) return;
    
    try {
      await api.post(`/messages/mark-read`, {
        sender: partner.contactEmail,
        receiver: user.email
      });
      
      if (partner.id) {
        updateUnreadCount(partner.id, false);
      }
      
      setMessages(prev => prev.map(msg => 
        msg.senderEmail === partner.contactEmail && !msg.readStatus
          ? { ...msg, readStatus: true }
          : msg
      ));
      
    } catch (err) {
      console.log("Error marking messages as read:", err);
    }
  };

  const sendTypingIndicator = (isTypingNow) => {
    if (!stompClient || !stompClient.connected || !partner) return;
    
    try {
      stompClient.publish({
        destination: "/app/chat.typing",
        body: JSON.stringify({
          receiverEmail: partner.contactEmail,
          typing: isTypingNow
        })
      });
    } catch (error) {
      console.error("Error sending typing indicator:", error);
    }
  };

  const handleTyping = (e) => {
    setText(e.target.value);
    
    if (!isTyping) {
      setIsTyping(true);
      sendTypingIndicator(true);
    }
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      sendTypingIndicator(false);
    }, 1000);
  };

  const sendMessage = () => {
    if (!text.trim()) {
      console.log("Message is empty");
      return;
    }
    if (!partner) {
      console.log("No partner selected");
      return;
    }
    if (!stompClient || !stompClient.connected) {
      console.log("STOMP client not connected");
      alert("Connecting to chat server... Please wait.");
      return;
    }

    const payload = {
      senderEmail: user.email,
      receiverEmail: partner.contactEmail,
      content: text.trim(),
      sentAt: new Date().toISOString()
    };

    console.log("📤 Sending message to:", payload.receiverEmail);

    // Generate unique temporary ID for this message
    const tempId = `temp_${Date.now()}_${Math.random()}`;
    const tempMessage = {
      ...payload,
      id: tempId,
      readStatus: false,
      sentAt: new Date().toISOString(),
      isTemp: true
    };
    
    // Add message to UI immediately (optimistic update)
    console.log("Adding temporary message to UI");
    setMessages(prev => {
      const newMessages = [...prev, tempMessage];
      newMessages.sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
      return newMessages;
    });
    
    // Store pending message
    pendingMessagesRef.current.set(tempId, {
      payload,
      tempId,
      timestamp: Date.now()
    });
    
    // Clear input
    setText("");
    setReplyTo(null);
    sendTypingIndicator(false);
    
    // Scroll to bottom
    setTimeout(scrollToBottom, 100);
    
    // Send via WebSocket
    try {
      stompClient.publish({
        destination: "/app/chat.send",
        body: JSON.stringify(payload),
        headers: {
          "content-type": "application/json"
        }
      });
      console.log("✅ Message sent successfully via WebSocket");
      
      // Set timeout to remove temp message if server doesn't respond (fallback)
      setTimeout(() => {
        if (pendingMessagesRef.current.has(tempId)) {
          console.log("Server didn't confirm message, keeping temp message");
          // Convert temp message to permanent but mark as not synced
          setMessages(prev => prev.map(msg => 
            msg.id === tempId 
              ? { ...msg, isTemp: false, synced: false }
              : msg
          ));
          pendingMessagesRef.current.delete(tempId);
        }
      }, 5000);
      
    } catch (error) {
      console.error("❌ Error sending message:", error);
      // Remove the optimistic message if sending failed
      setMessages(prev => prev.filter(msg => msg.id !== tempId));
      pendingMessagesRef.current.delete(tempId);
      alert("Failed to send message. Please try again.");
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  if (!partner) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-8">
        <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        <h3 className="text-lg font-medium text-gray-600">No conversation selected</h3>
        <p className="text-sm text-gray-400 mt-1">Choose a contact to start messaging</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-full bg-gray-50">
      {/* Chat Header */}
      <div className="p-4 border-b bg-white shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-bold">
                {partner.name?.charAt(0).toUpperCase()}
              </div>
              <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${isConnected ? 'bg-green-500' : 'bg-gray-400'}`}></div>
            </div>
            <div>
              <h3 className="font-semibold text-gray-800">{partner.name}</h3>
              <p className="text-xs text-gray-500">
                {isConnected ? '🟢 Online' : '🔴 Offline'} 
              </p>
            </div>
          </div>
          
        </div>
      </div>

      {/* Reply indicator */}
      {replyTo && (
        <div className="bg-blue-50 border-l-4 border-blue-500 p-3 mx-4 mt-2 rounded flex justify-between items-center">
          <div className="flex-1">
            <p className="text-xs text-blue-600 font-semibold">Replying to:</p>
            <p className="text-sm text-gray-700 truncate">{replyTo.content}</p>
          </div>
          <button onClick={() => setReplyTo(null)} className="text-gray-500 hover:text-gray-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="flex justify-center items-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400">
            <div className="text-center">
              <p className="text-sm">No messages yet</p>
              <p className="text-xs">Send a message to start the conversation!</p>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => (
              <div
                key={msg.id || index}
                className={`flex ${msg.senderEmail === user.email ? "justify-end" : "justify-start"} animate-slide-in`}
              >
                <div className={`max-w-[70%] px-4 py-2 rounded-2xl ${
                  msg.senderEmail === user.email
                    ? "bg-blue-500 text-white rounded-br-sm"
                    : "bg-white text-gray-800 rounded-bl-sm shadow border"
                }`}>
                  <p className="text-sm break-words">{msg.content}</p>
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <p className={`text-xs ${msg.senderEmail === user.email ? "text-blue-100" : "text-gray-400"}`}>
                      {formatTime(msg.sentAt)}
                      {msg.isTemp && " ✓"}
                    </p>
                    {msg.senderEmail === user.email && msg.readStatus && (
                      <svg className="w-3 h-3 text-blue-200" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/>
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {typingUsers[partner?.contactEmail] && (
              <div className="flex justify-start">
                <div className="bg-white rounded-full px-4 py-2 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="border-t bg-white p-4">
        <div className="flex gap-2">
          <textarea
            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Type a message..."
            value={text}
            onChange={handleTyping}
            onKeyDown={handleKeyPress}
            rows={1}
            style={{ minHeight: '40px', maxHeight: '100px' }}
          />
          <button
            onClick={sendMessage}
            disabled={!text.trim() || !isConnected}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </div>
        {!isConnected && (
          <p className="text-xs text-red-500 mt-2">Reconnecting to chat server...</p>
        )}
      </div>

      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-slide-in {
          animation: slideIn 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}

export default ChatBox;