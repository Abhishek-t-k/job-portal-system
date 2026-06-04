// api.jsx - COMPLETE WORKING VERSION WITH JWT TOKEN
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8080",
  withCredentials: true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN"
});

// Track CSRF token refresh state
let isFetchingCsrf = false;
let csrfPromise = null;

// Track JWT refresh state
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Function to ensure we have a valid CSRF token
const ensureCsrfToken = async () => {
  const csrfToken = document.cookie
    .split("; ")
    .find(row => row.startsWith("XSRF-TOKEN"))
    ?.split("=")[1];
  
  if (csrfToken) {
    return csrfToken;
  }
  
  if (isFetchingCsrf) {
    return csrfPromise;
  }
  
  isFetchingCsrf = true;
  console.log("🔄 Fetching CSRF token...");
  
  csrfPromise = api.get("/csrf-token", { skipCsrf: true })
    .then(() => new Promise(resolve => setTimeout(resolve, 100)))
    .then(() => {
      const newToken = document.cookie
        .split("; ")
        .find(row => row.startsWith("XSRF-TOKEN"))
        ?.split("=")[1];
      return newToken;
    })
    .finally(() => {
      isFetchingCsrf = false;
      csrfPromise = null;
    });
  
  return csrfPromise;
};

// 🔥 REQUEST INTERCEPTOR - Add JWT token to EVERY request
api.interceptors.request.use(async (config) => {
  console.log(`📤 ${config.method.toUpperCase()} ${config.url}`);
  
  // 🔥 CRITICAL: Add JWT token to Authorization header
  const token = localStorage.getItem('jwt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log("🔑 JWT token added to request");
  } else {
    console.log("");
  }
  
  // Skip CSRF for auth endpoints
  const isAuthEndpoint = config.url?.includes('/auth/') || config.url?.includes('/csrf-token');
  
  if (config.method !== 'get' && !isAuthEndpoint && !config.skipCsrf) {
    await ensureCsrfToken();
    const csrfToken = document.cookie
      .split("; ")
      .find(row => row.startsWith("XSRF-TOKEN"))
      ?.split("=")[1];
    if (csrfToken) {
      config.headers["X-XSRF-TOKEN"] = csrfToken;
      console.log("🔐 CSRF token added");
    }
  }
  
  return config;
}, (error) => Promise.reject(error));

// 🔥 RESPONSE INTERCEPTOR - Handle 401 with token refresh
api.interceptors.response.use(
  (response) => {
    console.log(`✅ ${response.config.url} - ${response.status}`);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    
    // Handle 401 - Token expired
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes('/auth/refresh')) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return api(originalRequest);
          })
          .catch(err => Promise.reject(err));
      }
      
      originalRequest._retry = true;
      isRefreshing = true;
      
      try {
        console.log("🔄 Refreshing authentication...");
        
        // Try to refresh using refresh token cookie
        const refreshResponse = await axios.post(
          'http://localhost:8080/auth/refresh',
          {},
          { 
            withCredentials: true,
            headers: { 'Content-Type': 'application/json' }
          }
        );
        
        console.log("Refresh response:", refreshResponse.data);
        
        // Get new token from response (trying both possible field names)
        let newToken = refreshResponse.data?.accessToken || refreshResponse.data?.token;
        
        if (newToken) {
          console.log("✅ New token obtained");
          localStorage.setItem('jwt_token', newToken);
          api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          processQueue(null, newToken);
          return api(originalRequest);
        } else {
          throw new Error("No new token received");
        }
        
      } catch (refreshError) {
        console.error("❌ Token refresh failed:", refreshError);
        processQueue(refreshError, null);
        
        // Clear all auth data
        localStorage.removeItem('jwt_token');
        sessionStorage.clear();
        document.cookie.split(";").forEach(c => {
          document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
        });
        
        window.location.href = '/login';
        return Promise.reject(refreshError);
        
      } finally {
        isRefreshing = false;
      }
    }
    
    // Handle CSRF token errors (403 Forbidden)
    if (error.response?.status === 403 && !originalRequest._retryCsrf) {
      originalRequest._retryCsrf = true;
      document.cookie = "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      await ensureCsrfToken();
      return api(originalRequest);
    }
    
    return Promise.reject(error);
  }
);

export default api;