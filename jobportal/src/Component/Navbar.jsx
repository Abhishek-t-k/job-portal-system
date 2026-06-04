// Navbar.jsx - Add useEffect to listen for profile updates
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../Context/AuthContext";
import api from "../apis/api";

function Navbar({ onMenuClick }) {
  const { user, logout, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  // Auto-hide toast after 3 seconds
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast({ show: false, message: "", type: "success" });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
  };

  // Listen for profile updates
  useEffect(() => {
    const handleProfileUpdate = () => {
      console.log("Profile update detected in Navbar, refreshing...");
      refreshUser();
    };
    
    const handleStorageChange = (e) => {
      if (e.key === 'profileUpdatedTimestamp') {
        console.log("Storage change detected in Navbar, refreshing...");
        refreshUser();
      }
    };
    
    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [refreshUser]);

  const handleLogout = async () => {
    await logout();
    window.location.href = "/login";
  };

  const handleSwitchOwnRole = async () => {
    if (!user?.partner?.id) {
      showToast("No partner account found", "error");
      return;
    }

    setSwitchingRole(true);
    try {
      const response = await api.put(`/partners/${user.partner.id}/switch-own-role`);
      
      if (response.data?.newToken) {
        localStorage.setItem('jwt_token', response.data.newToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${response.data.newToken}`;
        await refreshUser();
        showToast(response.data.message || "Role switched successfully ✅", "success");
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else if (response.data?.error) {
        showToast(response.data.error, "error");
      } else {
        showToast(response.data.message || "Role switched successfully ✅", "success");
        await refreshUser();
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    } catch (err) {
      console.error("Role switch error:", err);
      const errorMsg = err.response?.data?.error || "Failed to switch role";
      showToast(errorMsg, "error");
    } finally {
      setSwitchingRole(false);
      setOpen(false);
    }
  };

  const ref = useRef();
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const canSwitchRole = (user?.role === "PARTNER_USER" || user?.role === "CLIENT_USER") && 
                        user?.partner?.canSwitchRole === true;

  const ToastNotification = () => {
    if (!toast.show) return null;
    
    return (
      <div className="fixed top-20 right-4 z-50 animate-slide-in">
        <div className={`rounded-lg shadow-lg p-4 min-w-[320px] max-w-md ${
          toast.type === "success" ? "bg-green-500" : 
          toast.type === "error" ? "bg-red-500" : "bg-blue-500"
        } text-white`}>
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              {toast.type === "success" && (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
              {toast.type === "error" && (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
              {toast.type === "info" && (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{toast.message}</p>
            </div>
            <button
              onClick={() => setToast({ show: false, message: "", type: "success" })}
              className="flex-shrink-0 text-white hover:text-gray-200"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <ToastNotification />
      
      <style >{`
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slideIn 0.3s ease-out;
        }
      `}</style>
      
      <nav className="bg-white shadow-md px-6 py-3 flex justify-between items-center relative z-30">
        <button
          className="md:hidden text-2xl text-gray-600 hover:text-gray-900 focus:outline-none"
          onClick={onMenuClick}
        >
          ☰
        </button>

        <h2 className="font-semibold text-lg text-gray-800">
          Welcome {user?.fullName || "User"}!
        </h2>

        <div ref={ref} className="relative">
          <div
            onClick={() => setOpen(!open)}
            className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 px-3 py-1 rounded-lg transition-colors"
          >
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-full flex items-center justify-center font-semibold shadow-sm">
              {user?.fullName?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-medium text-gray-700">{user?.fullName}</p>
              <p className="text-xs text-gray-500">{user?.role?.replace('_', ' ')}</p>
            </div>
            <svg 
              className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {open && (
            <div className="absolute right-0 mt-2 w-64 bg-white shadow-lg rounded-lg border border-gray-100 overflow-hidden z-50">
              <div className="p-4 border-b bg-gray-50">
                <p className="font-semibold text-gray-800">{user?.fullName}</p>
                <p className="text-sm text-gray-500 mt-1">{user?.email}</p>
                <p className="text-xs text-blue-600 mt-1 font-medium">
                  {user?.role?.replace('_', ' ')}
                </p>
                {user?.client && (
                  <p className="text-xs text-gray-500 mt-1">
                    Client: {user.client.name}
                  </p>
                )}
                {user?.partner?.canSwitchRole && (
                  <p className="text-xs text-green-600 mt-1">
                    ✓ Can switch roles
                  </p>
                )}
              </div>

              <div className="py-1">
                {canSwitchRole && (
                  <button
                    onClick={handleSwitchOwnRole}
                    disabled={switchingRole}
                    className="w-full text-left px-4 py-2.5 text-sm text-blue-600 hover:bg-blue-50 transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                    {switchingRole ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Switching...
                      </span>
                    ) : (
                      user?.role === "PARTNER_USER" ? "Switch to Client Mode" : "Switch to Partner Mode"
                    )}
                  </button>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>
    </>
  );
}

export default Navbar;