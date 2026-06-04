// Login.jsx - With Forgot Password functionality and blocked account check
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../apis/api";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function Login() {
  const [email, setEmail] = useState("admin@gmail.com");
  const [password, setPassword] = useState("123456");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const navigate = useNavigate();
  const { setUser } = useAuth();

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

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    try {
      const response = await api.post("/auth/login", { email, password });
      
      console.log("Login response:", response.data);
      
      // Get user details
      const userRes = await api.get("/users/me");
      const userData = userRes.data;
      
      // Check if user is blocked
      if (userData.status === "BLOCKED") {
        setError("Your account has been blocked. Please contact administrator.");
        setLoading(false);
        return;
      }
      
      // 🔥 Check if partner is blocked
      if (userData.role === "PARTNER_USER" && userData.partner) {
        try {
          const partnerRes = await api.get(`/partners/${userData.partner.id}`);
          if (partnerRes.data.status === "BLOCKED") {
            setError("Your partner account has been blocked. Please contact administrator.");
            setLoading(false);
            return;
          }
        } catch (partnerErr) {
          console.log("Error checking partner status:", partnerErr);
        }
      }
      
      // 🔥 Check if client is blocked
      if (userData.role === "CLIENT_USER" && userData.client) {
        try {
          const clientRes = await api.get(`/clients/${userData.client.id}`);
          if (clientRes.data.status === "BLOCKED") {
            setError("Your client account has been blocked. Please contact administrator.");
            setLoading(false);
            return;
          }
        } catch (clientErr) {
          console.log("Error checking client status:", clientErr);
        }
      }
      
      setUser(userData);
      navigate("/dashboard");
      
    } catch (err) {
      console.error("Login error:", err);
      
      if (err.response?.status === 401) {
        const errorMessage = err.response?.data?.message;
        
        if (errorMessage === "Invalid password") {
          setError("Invalid password. Please try again.");
        } else if (errorMessage === "User not found") {
          setError("User not found. Please check your email address.");
        } else {
          setError("Invalid email or password. Please try again.");
        }
      } else if (err.response?.status === 403) {
        setError("Your account has been blocked. Please contact administrator.");
      } else {
        setError("Login failed. Please try again later.");
      }
      
      setPassword("");
      
    } finally {
      setLoading(false);
    }
  };

  // Handle Forgot Password - Send OTP
  const handleSendOtp = async () => {
    if (!forgotEmail.trim()) {
      setForgotError("Please enter your email address");
      return;
    }

    setForgotLoading(true);
    setForgotError("");
    setForgotSuccess("");
    
    try {
      const response = await api.post("/auth/forgot-password", { email: forgotEmail });
      
      if (response.data.message) {
        setOtpSent(true);
        setForgotSuccess(response.data.message);
        showToast("OTP sent to your email!", "success");
        
        // Show OTP in console for testing (remove in production)
        if (response.data.otp) {
          console.log("Your OTP is:", response.data.otp);
        }
      }
    } catch (err) {
      console.error("Error sending OTP:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Failed to send OTP";
      setForgotError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setForgotLoading(false);
    }
  };

  // Handle Reset Password
  const handleResetPassword = async () => {
    if (!otp.trim()) {
      setForgotError("Please enter the OTP");
      return;
    }
    
    if (!newPassword.trim()) {
      setForgotError("Please enter a new password");
      return;
    }
    
    if (newPassword.length < 6) {
      setForgotError("Password must be at least 6 characters");
      return;
    }
    
    if (newPassword !== confirmPassword) {
      setForgotError("Passwords do not match");
      return;
    }

    setForgotLoading(true);
    setForgotError("");
    
    try {
      const response = await api.post("/auth/reset-password", {
        email: forgotEmail,
        otp: otp,
        newPassword: newPassword
      });
      
      setForgotSuccess("Password reset successfully! You can now login.");
      showToast("Password reset successfully! Please login with your new password.", "success");
      
      // Close modal after 2 seconds
      setTimeout(() => {
        setShowForgotModal(false);
        resetForgotForm();
      }, 2000);
      
    } catch (err) {
      console.error("Error resetting password:", err);
      const errorMsg = err.response?.data || "Failed to reset password";
      setForgotError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setForgotLoading(false);
    }
  };

  const resetForgotForm = () => {
    setForgotEmail("");
    setOtpSent(false);
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setForgotError("");
    setForgotSuccess("");
    setForgotLoading(false);
  };

  const closeModal = () => {
    setShowForgotModal(false);
    resetForgotForm();
  };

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
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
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

      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
        <div>
          <h2 className="text-center text-3xl font-extrabold text-gray-900">
            Sign in to your account
          </h2>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          {error && (
            <div className="rounded-md bg-red-50 p-4 border border-red-200">
              <div className="text-sm text-red-700">{error}</div>
            </div>
          )}
          
          <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                placeholder="Email address"
              />
            </div>
            <div>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                placeholder="Password"
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                resetForgotForm();
                setShowForgotModal(true);
              }}
              className="text-sm text-blue-600 hover:text-blue-500"
            >
              Forgot password?
            </button>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-300"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </div>
        </form>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={showForgotModal}
        onClose={closeModal}
        title="Reset Password"
      >
        <div className="space-y-4">
          {!otpSent ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  We'll send a 6-digit OTP to this email
                </p>
              </div>

              {forgotError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-600">{forgotError}</p>
                </div>
              )}

              {forgotSuccess && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-sm text-green-600">{forgotSuccess}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-600">
                  An OTP has been sent to <strong>{forgotEmail}</strong>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enter OTP
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  maxLength={6}
                  className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 characters)"
                  className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {forgotError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-600">{forgotError}</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={closeModal}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancel
          </button>

          {!otpSent ? (
            <button
              onClick={handleSendOtp}
              disabled={forgotLoading || !forgotEmail}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-blue-400"
            >
              {forgotLoading ? "Sending..." : "Send OTP"}
            </button>
          ) : (
            <button
              onClick={handleResetPassword}
              disabled={forgotLoading || !otp || !newPassword || !confirmPassword}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-green-400"
            >
              {forgotLoading ? "Resetting..." : "Reset Password"}
            </button>
          )}
        </div>
      </Modal>
    </div>
  );
}

export default Login;