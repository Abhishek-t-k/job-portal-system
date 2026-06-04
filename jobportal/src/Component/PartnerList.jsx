import { useEffect, useState } from "react";
import api from "../apis/api";

function PartnerList({ onSelect, selectedPartner, onUnreadCountUpdate }) {
  const [users, setUsers] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadUsers();
    loadUnreadCountsFromStorage();
    
    const handleStorageChange = () => {
      loadUnreadCountsFromStorage();
    };
    window.addEventListener('storage', handleStorageChange);
    
    const interval = setInterval(() => {
      loadUnreadCountsFromStorage();
    }, 2000);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  const loadUnreadCountsFromStorage = () => {
    try {
      const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
      console.log("Loaded unread counts from storage:", storedCounts);
      setUnreadCounts(storedCounts);
    } catch (err) {
      console.error("Error loading unread counts:", err);
    }
  };

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      console.log("Fetching chat users...");
      const res = await api.get("/chat/users");
      console.log("Chat users response:", res.data);
      
      let usersArray = [];
      if (res.data && Array.isArray(res.data)) {
        usersArray = res.data;
      } else if (res.data && typeof res.data === 'object') {
        if (res.data.content && Array.isArray(res.data.content)) {
          usersArray = res.data.content;
        } else {
          usersArray = [];
        }
      }
      
      // Transform UUID to string for consistent handling
      const transformedUsers = usersArray.map((user) => ({
        id: user.id ? user.id.toString() : null,
        name: user.name,
        contactEmail: user.contactEmail,
        lastMessage: user.lastMessage || "",
        lastMessageTime: user.lastMessageTime,
        blocked: user.blocked || false
      })).filter(user => user.id !== null);
      
      console.log("Transformed users with UUID strings:", transformedUsers);
      setUsers(transformedUsers);
      
    } catch (err) {
      console.error("Error loading chat users:", err);
      setError(err.response?.data?.message || "Failed to load contacts");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPartner = (user) => {
    console.log("Selected partner:", user);
    console.log("Partner ID (UUID):", user.id);
    
    if (!user.id) {
      console.error("Partner has no ID!", user);
      return;
    }
    
    onSelect(user);
    
    // Clear unread count for this partner using UUID string
    const partnerId = String(user.id);
    const storedCounts = JSON.parse(localStorage.getItem('chatUnreadCounts') || '{}');
    if (storedCounts[partnerId]) {
      delete storedCounts[partnerId];
      localStorage.setItem('chatUnreadCounts', JSON.stringify(storedCounts));
      setUnreadCounts(storedCounts);
      if (onUnreadCountUpdate) {
        onUnreadCountUpdate(partnerId, false);
      }
    }
  };

  const filteredUsers = users.filter(user =>
    user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.contactEmail?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTotalUnreadCount = () => {
    const total = Object.values(unreadCounts).reduce((sum, count) => sum + count, 0);
    return total;
  };

  if (loading) {
    return (
      <div className="w-full md:w-80 bg-white border-r border-gray-200 flex flex-col h-full">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold">Chats</h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full md:w-80 bg-white border-r border-gray-200 flex flex-col h-full">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold">Chats</h2>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center text-red-500">
            <p className="text-sm">{error}</p>
            <button 
              onClick={loadUsers}
              className="mt-2 text-blue-500 text-sm underline"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full md:w-80 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base md:text-lg font-semibold text-gray-800">Chats</h2>
            <p className="text-xs text-gray-500">{users.length} contact{users.length !== 1 ? 's' : ''}</p>
          </div>
          {getTotalUnreadCount() > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold rounded-full px-2 py-1">
              {getTotalUnreadCount()} new
            </span>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="p-2 md:p-3 border-b border-gray-100">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3 h-3 md:w-4 md:h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 md:pl-9 pr-3 py-1.5 md:py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs md:text-sm"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto">
        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 p-4">
            <svg className="w-10 h-10 md:w-12 md:h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-xs md:text-sm">No conversations found</p>
            {searchTerm && (
              <p className="text-xs text-gray-400 mt-1">Try a different search</p>
            )}
          </div>
        ) : (
          filteredUsers.map((user) => {
            const unreadCount = unreadCounts[user.id] || 0;
            const isSelected = selectedPartner?.id === user.id;
            
            return (
              <div
                key={user.id}
                onClick={() => handleSelectPartner(user)}
                className={`p-2 md:p-3 border-b border-gray-100 cursor-pointer transition-all duration-200 ${
                  isSelected 
                    ? "bg-blue-50 border-l-4 border-l-blue-500" 
                    : "hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
                    {/* Avatar */}
                    <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center text-white font-bold shadow-sm flex-shrink-0 text-sm md:text-base ${
                      isSelected 
                        ? "bg-gradient-to-br from-blue-500 to-blue-600" 
                        : "bg-gradient-to-br from-gray-500 to-gray-600"
                    }`}>
                      {user.name?.charAt(0).toUpperCase() || "?"}
                    </div>
                    
                    {/* User Info */}
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium truncate text-xs md:text-sm ${
                        isSelected ? "text-blue-700" : "text-gray-800"
                      }`}>
                        {user.name || "Unknown"}
                      </p>
                      <p className="text-[10px] md:text-xs text-gray-400 truncate">
                        {user.contactEmail || "No email"}
                      </p>
                      {user.lastMessage && (
                        <p className="text-[10px] text-gray-400 truncate mt-0.5">
                          {user.lastMessage.length > 30 
                            ? user.lastMessage.substring(0, 30) + "..." 
                            : user.lastMessage}
                        </p>
                      )}
                    </div>
                  </div>
                  
                  {/* Unread Count Badge */}
                  {unreadCount > 0 && (
                    <div className="flex-shrink-0 ml-1 md:ml-2">
                      <span className={`flex items-center justify-center min-w-[18px] h-4 md:min-w-[20px] md:h-5 px-1 md:px-1.5 rounded-full text-[10px] md:text-xs font-bold ${
                        isSelected ? "bg-blue-500 text-white" : "bg-red-500 text-white"
                      }`}>
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default PartnerList;