import { useState, useEffect } from "react";
import PartnerList from "./PartnerList";
import ChatBox from "./ChatBox";

function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [totalUnreadCount, setTotalUnreadCount] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const [users, setUsers] = useState([]);

  // Check for mobile screen
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load unread counts and setup notification
  useEffect(() => {
    loadUnreadCounts();
    
    // Listen for new messages (for notifications)
    const handleNewMessage = (event) => {
      if (!open && event.detail) {
        setLastMessage(event.detail);
        setShowNotification(true);
        setTimeout(() => setShowNotification(false), 5000);
        
        // Show browser notification
        if (Notification.permission === 'granted') {
          new Notification('New Message', {
            body: `${event.detail.senderName}: ${event.detail.content}`,
            icon: '/chat-icon.png'
          });
        }
      }
    };
    
    // Listen for messages from unknown senders
    const handleNewMessageFromUnknown = (event) => {
      if (event.detail) {
        // Refresh user list to get the new sender
        loadUsers();
      }
    };
    
    window.addEventListener('newMessage', handleNewMessage);
    window.addEventListener('newMessageFromUnknown', handleNewMessageFromUnknown);
    
    // Request notification permission
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
    
    return () => {
      window.removeEventListener('newMessage', handleNewMessage);
      window.removeEventListener('newMessageFromUnknown', handleNewMessageFromUnknown);
    };
  }, [open]);

  const loadUsers = async () => {
    // This function will be implemented if needed
    console.log("Loading users...");
  };

  const loadUnreadCounts = () => {
    try {
      const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
      const total = Object.values(storedCounts).reduce((sum, count) => sum + count, 0);
      setTotalUnreadCount(total);
      
      // Update document title with unread count
      if (total > 0) {
        document.title = `(${total}) Chat`;
      } else {
        document.title = 'Chat';
      }
    } catch (err) {
      console.log("Error loading unread counts:", err);
    }
  };

  const handleUnreadCountUpdate = (partnerId, increment) => {
    if (!partnerId) return;
    
    const partnerIdStr = String(partnerId);
    
    if (increment) {
      const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
      storedCounts[partnerIdStr] = (storedCounts[partnerIdStr] || 0) + 1;
      localStorage.setItem('chatUnreadCounts', JSON.stringify(storedCounts));
      
      const total = Object.values(storedCounts).reduce((sum, count) => sum + count, 0);
      setTotalUnreadCount(total);
      document.title = `(${total}) Chat`;
    } else {
      const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
      delete storedCounts[partnerIdStr];
      localStorage.setItem('chatUnreadCounts', JSON.stringify(storedCounts));
      
      const total = Object.values(storedCounts).reduce((sum, count) => sum + count, 0);
      setTotalUnreadCount(total);
      document.title = total > 0 ? `(${total}) Chat` : 'Chat';
    }
  };

  const handleOpenWidget = () => {
    setOpen(true);
    setIsMinimized(false);
  };

  const handleCloseWidget = () => {
    setOpen(false);
    setIsMinimized(false);
    setSelectedPartner(null);
  };

  const handleMinimize = () => {
    setIsMinimized(true);
  };

  const handleRestore = () => {
    setIsMinimized(false);
  };

  return (
    <>
      {/* Floating notification */}
      {showNotification && lastMessage && (
        <div className="fixed top-4 right-4 bg-white rounded-lg shadow-xl p-3 md:p-4 max-w-sm z-50 animate-slide-down border-l-4 border-blue-500">
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="font-semibold text-sm">{lastMessage.senderName}</p>
              <p className="text-xs text-gray-600">{lastMessage.content}</p>
            </div>
            <button onClick={() => setShowNotification(false)} className="text-gray-400 hover:text-gray-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Chat Button */}
      <button
        onClick={handleOpenWidget}
        className="fixed bottom-4 right-4 md:bottom-6 md:right-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white w-12 h-12 md:w-14 md:h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center z-50 group"
      >
        <svg className="w-5 h-5 md:w-6 md:h-6 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        {totalUnreadCount > 0 && !open && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full min-w-[18px] h-4 md:min-w-[20px] md:h-5 px-1 flex items-center justify-center animate-pulse">
            {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
          </span>
        )}
      </button>

      {/* Full Chat Window */}
      {open && !isMinimized && (
        <div className={`fixed bottom-4 right-4 md:bottom-24 md:right-6 bg-white shadow-2xl rounded-2xl flex overflow-hidden z-50 transition-all duration-300 animate-slide-up ${
          isMobile ? 'w-[calc(100vw-2rem)] h-[calc(100vh-2rem)]' : 'w-[95vw] md:w-[900px] h-[80vh] md:h-[600px]'
        }`}>
          
          {/* Header Bar */}
          <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-3 py-2 md:px-4 md:py-3 rounded-t-2xl z-10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-white/20 flex items-center justify-center">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-xs md:text-sm">
                  Messages {totalUnreadCount > 0 && `(${totalUnreadCount} new)`}
                </h3>
                <p className="text-[10px] md:text-xs text-blue-100 hidden sm:block">
                  {selectedPartner ? `Chatting with ${selectedPartner.name}` : 'Select a contact'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              <button
                onClick={handleMinimize}
                className="text-white/80 hover:text-white transition-colors p-1"
                title="Minimize"
              >
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </button>
              <button
                onClick={handleCloseWidget}
                className="text-white/80 hover:text-white transition-colors p-1"
                title="Close"
              >
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex w-full mt-12 md:mt-14">
            {(!isMobile || (isMobile && !selectedPartner)) && (
              <div className={isMobile ? 'w-full' : ''}>
                <PartnerList
                  onSelect={setSelectedPartner}
                  selectedPartner={selectedPartner}
                  onUnreadCountUpdate={handleUnreadCountUpdate}
                />
              </div>
            )}
            {(!isMobile || (isMobile && selectedPartner)) && (
              <div className={isMobile ? 'w-full' : 'flex-1'}>
                <ChatBox
                  partner={selectedPartner}
                  onUnreadCountUpdate={handleUnreadCountUpdate}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimized Chat Window */}
      {open && isMinimized && (
        <div 
          onClick={handleRestore}
          className="fixed bottom-4 right-4 md:bottom-24 md:right-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white w-[calc(100vw-2rem)] md:w-80 p-2 md:p-3 rounded-xl shadow-xl cursor-pointer hover:shadow-2xl transition-all duration-300 z-50 animate-slide-up"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm md:text-base truncate">
                  Messages {totalUnreadCount > 0 && `(${totalUnreadCount})`}
                </p>
                <p className="text-[10px] md:text-xs text-blue-100 truncate">
                  {selectedPartner 
                    ? `Chatting with ${selectedPartner.name}` 
                    : totalUnreadCount > 0 
                    ? `${totalUnreadCount} unread message${totalUnreadCount > 1 ? 's' : ''}`
                    : "No conversation selected"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
              {totalUnreadCount > 0 && (
                <span className="bg-red-500 text-white text-xs font-bold rounded-full px-1.5 py-0.5 md:px-2">
                  {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
                </span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseWidget();
                }}
                className="text-white/80 hover:text-white transition-colors p-1"
                title="Close"
              >
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes slide-down {
          from {
            opacity: 0;
            transform: translateY(-20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
        
        .animate-slide-down {
          animation: slide-down 0.3s ease-out;
        }
      `}</style>
    </>
  );
}

export default ChatWidget;