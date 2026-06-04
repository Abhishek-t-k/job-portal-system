import { useEffect, useState } from "react";
import api from "../apis/api";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function PartnerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true); // Changed from false to true
  const [updating, setUpdating] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [editForm, setEditForm] = useState({
    name: "",
    contactEmail: "",
    contactPhone: "",
    status: ""
  });
  const { refreshUser } = useAuth();
  const location = useLocation();

  // Check URL parameters for edit mode
  const queryParams = new URLSearchParams(location.search);
  const shouldEdit = queryParams.get('edit') === 'true';

  useEffect(() => {
    fetchPartner();
    checkCurrentUser();
  }, [id]);

  // Auto-hide toast after 3 seconds
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast({ show: false, message: "", type: "success" });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  // Auto-open edit modal when partner is loaded and edit parameter is true
  useEffect(() => {
    if (!loading && partner && shouldEdit && currentUser && (currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN")) {
      setEditForm({
        name: partner.name || "",
        contactEmail: partner.contactEmail || "",
        contactPhone: partner.contactPhone || "",
        status: partner.status || "ACTIVE"
      });
      setShowEditModal(true);
      // Clean up URL by removing the edit parameter
      navigate(`/partners/${id}`, { replace: true });
    }
  }, [loading, partner, shouldEdit, currentUser, id, navigate]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
  };

  const fetchPartner = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/partners/${id}`);
      console.log("Partner data:", res.data);
      setPartner(res.data);
      setEditForm({
        name: res.data.name || "",
        contactEmail: res.data.contactEmail || "",
        contactPhone: res.data.contactPhone || "",
        status: res.data.status || "ACTIVE"
      });
    } catch (err) {
      console.error("Fetch error:", err);
      showToast(err.response?.data?.error || "Error fetching partner details", "error");
    } finally {
      setLoading(false); // Make sure this is set to false
    }
  };

  const checkCurrentUser = async () => {
    try {
      const res = await api.get("/users/me");
      setCurrentUser(res.data);
      console.log("Current user role:", res.data.role);
    } catch (err) {
      console.error("Failed to get current user:", err);
    }
  };

  const handleEditChange = (e) => {
    setEditForm({
      ...editForm,
      [e.target.name]: e.target.value
    });
  };

  // Check if edit form has changed
  const hasEditFormChanged = () => {
    return (
      editForm.name !== partner?.name ||
      editForm.contactEmail !== partner?.contactEmail ||
      editForm.contactPhone !== (partner?.contactPhone || "") ||
      editForm.status !== partner?.status
    );
  };

  // Update Partner
  const handleUpdate = async () => {
    // Check if any changes were made
    if (!hasEditFormChanged()) {
      showToast("No changes to update", "info");
      setShowEditModal(false);
      return;
    }

    if (!editForm.name.trim()) {
      showToast("Partner name is required", "error");
      return;
    }
    if (!editForm.contactEmail.trim()) {
      showToast("Email is required", "error");
      return;
    }

    setUpdating(true);
    try {
      const response = await api.put(`/partners/${id}`, editForm);
      
      if (response.data?.message) {
        showToast(response.data.message || "Partner updated successfully ✅", "success");
        setShowEditModal(false);
        fetchPartner();
        
        if (currentUser?.partner?.id === id) {
          await refreshUser();
        }
      } else {
        showToast(response.data?.error || "Failed to update partner", "error");
      }
    } catch (err) {
      console.error("Error updating partner:", err);
      showToast(err.response?.data?.error || "Error updating partner ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Block Partner
  const handleBlockPartner = async () => {
    setUpdating(true);
    try {
      const response = await api.put(`/partners/${id}/block`);
      
      if (response.data?.message) {
        showToast(response.data.message || "Partner blocked successfully ✅", "success");
        fetchPartner();
        
        if (currentUser?.partner?.id === id) {
          await refreshUser();
        }
      } else {
        showToast(response.data?.error || "Failed to block partner", "error");
      }
    } catch (err) {
      console.error("Error blocking partner:", err);
      showToast(err.response?.data?.error || "Error blocking partner ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Unblock Partner
  const handleUnblockPartner = async () => {
    setUpdating(true);
    try {
      const response = await api.put(`/partners/${id}/unblock`);
      
      if (response.data?.message) {
        showToast(response.data.message || "Partner unblocked successfully ✅", "success");
        fetchPartner();
        
        if (currentUser?.partner?.id === id) {
          await refreshUser();
        }
      } else {
        showToast(response.data?.error || "Failed to unblock partner", "error");
      }
    } catch (err) {
      console.error("Error unblocking partner:", err);
      showToast(err.response?.data?.error || "Error unblocking partner ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Grant Switch Permission
  const handleGrantSwitchPermission = async () => {
    setUpdating(true); // Changed from setLoading to setUpdating for consistency
    try {
      const response = await api.put(`/partners/${id}/grant-switch-permission`);
      
      if (response.data?.success) {
        showToast("✅ Partner can now switch between Partner and Client roles!", "success");
        fetchPartner();
        
        if (currentUser?.partner?.id === id) {
          await refreshUser();
        }
      } else {
        showToast(response.data?.message || "Failed to grant permission", "error");
      }
    } catch (err) {
      console.error("Error:", err);
      showToast(err.response?.data?.error || "Error granting permission ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Revoke Permission
  const handleRevokePermission = async () => {
    setUpdating(true);
    try {
      const response = await api.put(`/partners/${id}/revoke-switch-permission`);
      
      if (response.data?.success) {
        showToast("❌ Permission revoked. Partner can no longer switch roles.", "success");
        fetchPartner();
        
        if (currentUser?.partner?.id === id) {
          await refreshUser();
        }
      }
    } catch (err) {
      console.error("Error:", err);
      showToast(err.response?.data?.error || "Error revoking permission ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  const isAdmin = currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN";

  // Toast Notification Component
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
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading partner details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!partner) {
    return (
      <div className="p-6">
        <ToastNotification />
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Partner not found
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

      {/* Header with Back Button */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate("/partners")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Partners
        </button>
      </div>

      {/* Partner Details Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">Partner Details</h2>
              <p className="text-gray-600 mt-1">View and manage partner information</p>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                <button
                  onClick={() => setShowEditModal(true)}
                  className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Partner
                </button>
                {partner.status !== "BLOCKED" ? (
                  <button
                    onClick={handleBlockPartner}
                    disabled={updating}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 disabled:bg-red-400 disabled:cursor-not-allowed"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                    Block Partner
                  </button>
                ) : (
                  <button
                    onClick={handleUnblockPartner}
                    disabled={updating}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:bg-green-400 disabled:cursor-not-allowed"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Unblock Partner
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Partner Name */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Partner Name</label>
              <p className="text-lg font-semibold text-gray-900">{partner.name}</p>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Status</label>
              <div>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                  partner.status === "ACTIVE"
                    ? "bg-green-100 text-green-800"
                    : partner.status === "BLOCKED"
                    ? "bg-red-100 text-red-800"
                    : "bg-gray-100 text-gray-800"
                }`}>
                  {partner.status || "ACTIVE"}
                </span>
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Email Address</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <p className="text-gray-900">{partner.contactEmail}</p>
              </div>
            </div>

            {/* Phone */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Phone Number</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <p className="text-gray-900">{partner.contactPhone || "N/A"}</p>
              </div>
            </div>

            {/* Switch Permission Status */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-sm font-medium text-gray-500">Role Switch Permission</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                  partner.canSwitchRole
                    ? "bg-green-100 text-green-800"
                    : "bg-gray-100 text-gray-600"
                }`}>
                  {partner.canSwitchRole ? "Enabled" : "Disabled"}
                </span>
                {partner.canSwitchRole && (
                  <span className="text-xs text-green-600">
                    Partner can switch between roles
                  </span>
                )}
              </div>
            </div>

            {/* Created At */}
            {partner.createdAt && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Created At</label>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-gray-900">{new Date(partner.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons - Only for Admin */}
          {isAdmin && (
            <div className="flex gap-3 mt-8 pt-6 border-t border-gray-200">
              <button
                onClick={() => navigate("/partners")}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
              >
                Back to Partners
              </button>

              {!partner.canSwitchRole ? (
                <button
                  onClick={handleGrantSwitchPermission}
                  disabled={updating}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center gap-2 disabled:bg-green-400 disabled:cursor-not-allowed"
                >
                  {updating ? (
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  Grant Switch Permission
                </button>
              ) : (
                <button
                  onClick={handleRevokePermission}
                  disabled={updating}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium flex items-center gap-2 disabled:bg-red-400 disabled:cursor-not-allowed"
                >
                  {updating ? (
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  )}
                  Revoke Permission
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit Partner Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditForm({
            name: partner?.name || "",
            contactEmail: partner?.contactEmail || "",
            contactPhone: partner?.contactPhone || "",
            status: partner?.status || "ACTIVE"
          });
        }}
        title="Edit Partner"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Partner Name *
            </label>
            <input
              type="text"
              name="name"
              value={editForm.name}
              onChange={handleEditChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              name="contactEmail"
              value={editForm.contactEmail}
              onChange={handleEditChange}
              disabled
              className="w-full border border-gray-300 px-3 py-2 rounded-lg bg-gray-100 cursor-not-allowed"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              name="contactPhone"
              value={editForm.contactPhone}
              onChange={handleEditChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              name="status"
              value={editForm.status}
              onChange={handleEditChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => {
              setShowEditModal(false);
              setEditForm({
                name: partner?.name || "",
                contactEmail: partner?.contactEmail || "",
                contactPhone: partner?.contactPhone || "",
                status: partner?.status || "ACTIVE"
              });
            }}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            disabled={updating}
          >
            Cancel
          </button>

          <button
            onClick={handleUpdate}
            disabled={updating}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-green-400 disabled:cursor-not-allowed font-medium"
          >
            {updating ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Updating...
              </span>
            ) : (
              "Update Partner"
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default PartnerDetails;