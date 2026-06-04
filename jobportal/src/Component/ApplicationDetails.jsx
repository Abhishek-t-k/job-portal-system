import { useEffect, useState } from "react";
import api from "../apis/api";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";

function ApplicationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const { user } = useAuth();
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  useEffect(() => {
    fetchApplication();
  }, [id]);

  const fetchApplication = async () => {
    try {
      const res = await api.get(`/apply/${id}`);
      setApplication(res.data);
    } catch (err) {
      console.log("Error fetching application:", err);
      showToast("Failed to load application details", "error");
    } finally {
      setLoading(false);
    }
  };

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

  const updateStatus = async (newStatus) => {
    setUpdating(true);
    try {
      const res = await api.put(`/apply/${id}`, { status: newStatus });
      showToast(res.data.message || "Application status updated successfully ✅", "success");
      fetchApplication();
    } catch (err) {
      console.log("Error updating status:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Failed to update application status ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdating(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      APPLIED: "bg-blue-100 text-blue-800",
      SHORTLISTED: "bg-yellow-100 text-yellow-800",
      HIRED: "bg-green-100 text-green-800",
      REJECTED: "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  // Check if user can update status
  const canUpdateStatus = () => {
    if (isAdmin) return true;
    if (isClient) return true; // Clients can update status like admin
    if (isPartner) return false;
    return false;
  };

  // Get available status options - All options for Admin and Client (same as admin)
  const getAvailableStatusOptions = () => {
    const currentStatus = application?.status;
    
    // Admin and Client both get all status options
    if (isAdmin || isClient) {
      return [
        { value: "APPLIED", label: "Mark Applied", color: "bg-blue-500" },
        { value: "SHORTLISTED", label: "Shortlist", color: "bg-yellow-500" },
        { value: "HIRED", label: "Hire", color: "bg-green-500" },
        { value: "REJECTED", label: "Reject", color: "bg-red-500" }
      ];
    }
    
    return [];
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

  if (loading) {
    return (
      <div className="p-6">
        <ToastNotification />
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading application details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="p-6">
        <ToastNotification />
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Application not found
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <ToastNotification />
      
      <style jsx>{`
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

      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate("/apply")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Applications
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">Application Details</h2>
              <p className="text-gray-600 mt-1">Candidate Job Application</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(application.status)}`}>
              {application.status || "APPLIED"}
            </span>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Candidate Information */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Candidate Information</h3>
              <div className="space-y-2">
                <div>
                  <label className="text-sm font-medium text-gray-500">Full Name</label>
                  <p className="text-gray-900">{application.candidate?.fullName || application.candidate?.name || "N/A"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Email</label>
                  <p className="text-gray-900">{application.candidate?.email || "N/A"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Phone</label>
                  <p className="text-gray-900">{application.candidate?.phoneNormalized || "N/A"}</p>
                </div>
                {application.candidate?.nationality && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Nationality</label>
                    <p className="text-gray-900">{application.candidate?.nationality}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Job Information */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Job Information</h3>
              <div className="space-y-2">
                <div>
                  <label className="text-sm font-medium text-gray-500">Job Title</label>
                  <p className="text-gray-900">{application.job?.title || "N/A"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Vacancies</label>
                  <p className="text-gray-900">{application.job?.vacancyCount || "N/A"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Client</label>
                  <p className="text-gray-900">{application.job?.client?.name || "N/A"}</p>
                </div>
              </div>
            </div>

            {/* Application Details */}
            <div className="space-y-3 md:col-span-2">
              <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Application Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Submitted By</label>
                  <p className="text-gray-900">{application.partner?.name || "N/A"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Applied Date</label>
                  <p className="text-gray-900">{application.appliedAt ? new Date(application.appliedAt).toLocaleString() : "N/A"}</p>
                </div>
                {application.updatedAt && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Last Updated</label>
                    <p className="text-gray-900">{new Date(application.updatedAt).toLocaleString()}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Status Update Buttons - For Admin and Client (same permissions) */}
          {canUpdateStatus() && (
            <div className="mt-8 pt-6 border-t border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Update Status {isClient && "(As Client)"}
              </h3>
              <div className="flex flex-wrap gap-3">
                {getAvailableStatusOptions().map((option) => (
                  <button
                    key={option.value}
                    onClick={() => updateStatus(option.value)}
                    disabled={updating || application.status === option.value}
                    className={`px-4 py-2 ${option.color} text-white rounded-lg hover:opacity-80 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              
              {/* Simple info message for clients */}
              {isClient && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700">
                    ℹ️ You can update the application status to any of the options above.
                  </p>
                </div>
              )}
            </div>
          )}
          
          
        </div>
      </div>
    </div>
  );
}

export default ApplicationDetails;