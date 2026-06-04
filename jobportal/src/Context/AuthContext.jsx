// AuthContext.jsx
import { createContext, useContext, useState, useEffect } from "react";
import api from "../apis/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize token from localStorage
    const token = localStorage.getItem('jwt_token');
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
    
    // Listen for profile updates
    const handleProfileUpdate = () => {
      console.log("Profile updated, refreshing user data...");
      refreshUser();
    };
    
    const handleStorageChange = (e) => {
      if (e.key === 'profileUpdatedTimestamp') {
        console.log("Storage change detected, refreshing user data...");
        refreshUser();
      }
    };
    
    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('storage', handleStorageChange);
    
    if (window.location.pathname !== "/login") {
      checkAuth();
    } else {
      setLoading(false);
    }
    
    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const checkAuth = async () => {
    try {
      const res = await api.get("/users/me");
      setUser(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        setUser(null);
        localStorage.removeItem('jwt_token');
        delete api.defaults.headers.common['Authorization'];
      } else {
        console.log("Auth error:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    try {
      const res = await api.get("/users/me");
      setUser(res.data);
      console.log("User data refreshed:", res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to refresh user:", err);
      return null;
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
      localStorage.removeItem('jwt_token');
      delete api.defaults.headers.common['Authorization'];
      window.location.href = '/login';
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, logout, refreshUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);