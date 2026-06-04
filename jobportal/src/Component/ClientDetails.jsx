import { useEffect, useState } from "react";
import api from "../apis/api";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function ClientDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [editForm, setEditForm] = useState({
    name: "",
    contactEmail: "",
    contactPhone: "",
    status: ""
  });
  const { user } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isClientUser = user?.role === "CLIENT_USER";

  // Add this state and useEffect in ClientDetails.js
const location = useLocation();

// Add this useEffect to auto-open edit modal when edit=true parameter is present
useEffect(() => {
  const queryParams = new URLSearchParams(location.search);
  if (queryParams.get('edit') === 'true' && client && isAdmin) {
    setEditForm({
      name: client.name || "",
      contactEmail: client.contactEmail || "",
      contactPhone: client.contactPhone || "",
      status: client.status || "ACTIVE"
    });
    setShowEditModal(true);
    // Remove the edit parameter from URL without refreshing
    navigate(`/clients/${id}`, { replace: true });
  }
}, [location.search, client, isAdmin, id, navigate]);
  useEffect(() => {
    fetchClient();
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

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
  };

  const fetchClient = async () => {
    try {
      const res = await api.get(`/clients/${id}`);
      setClient(res.data);
      setEditForm({
        name: res.data.name || "",
        contactEmail: res.data.contactEmail || "",
        contactPhone: res.data.contactPhone || "",
        status: res.data.status || "ACTIVE"
      });
    } catch (err) {
      console.log("Error fetching client:", err);
      if (err.response?.status === 401) {
        showToast("Session expired. Please login again.", "error");
        navigate("/login");
      } else {
        showToast(err.response?.data?.error || "Failed to fetch client", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEditChange = (e) => {
    setEditForm({
      ...editForm,
      [e.target.name]: e.target.value
    });
  };

  // Check if form has changes
  const hasFormChanged = () => {
    return (
      editForm.name !== client?.name ||
      editForm.contactEmail !== client?.contactEmail ||
      editForm.contactPhone !== (client?.contactPhone || "") ||
      editForm.status !== client?.status
    );
  };

  // Update Client
  const handleUpdate = async () => {
    // Check if any changes were made
    if (!hasFormChanged()) {
      showToast("No changes to update", "info");
      setShowEditModal(false);
      return;
    }

    if (!editForm.name.trim()) {
      showToast("Client name is required", "error");
      return;
    }
    if (!editForm.contactEmail.trim()) {
      showToast("Email is required", "error");
      return;
    }

    setUpdating(true);
    try {
      const response = await api.put(`/clients/${id}`, editForm);
      
      if (response.data) {
        showToast(response.data.message || "Client updated successfully ✅", "success");
        setShowEditModal(false);
        fetchClient();
      } else {
        showToast(response.data?.error || "Failed to update client", "error");
      }
    } catch (err) {
      console.error("Error updating client:", err);
      showToast(err.response?.data?.error || "Error updating client ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Block Client
  const handleBlockClient = async () => {
    
    
    setUpdating(true);
    try {
      const response = await api.put(`/clients/${id}/block`);
      
      if (response.data?.message) {
        showToast(response.data.message || "Client blocked successfully ✅", "success");
        fetchClient();
      } else {
        showToast(response.data?.error || "Failed to block client", "error");
      }
    } catch (err) {
      console.error("Error blocking client:", err);
      showToast(err.response?.data?.error || "Error blocking client ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

  // Unblock Client
  const handleUnblockClient = async () => {
    
    
    setUpdating(true);
    try {
      const response = await api.put(`/clients/${id}/unblock`);
      
      if (response.data?.message) {
        showToast(response.data.message || "Client unblocked successfully ✅", "success");
        fetchClient();
      } else {
        showToast(response.data?.error || "Failed to unblock client", "error");
      }
    } catch (err) {
      console.error("Error unblocking client:", err);
      showToast(err.response?.data?.error || "Error unblocking client ❌", "error");
    } finally {
      setUpdating(false);
    }
  };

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
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading client details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="p-6">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Client not found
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
          onClick={() => navigate("/clients")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Clients
        </button>
      </div>

      {/* Client Details Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">Client Details</h2>
              <p className="text-gray-600 mt-1">View and manage client information</p>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditForm({
                      name: client?.name || "",
                      contactEmail: client?.contactEmail || "",
                      contactPhone: client?.contactPhone || "",
                      status: client?.status || "ACTIVE"
                    });
                    setShowEditModal(true);
                  }}
                  className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Client
                </button>
                {client.status !== "BLOCKED" ? (
                  <button
                    onClick={handleBlockClient}
                    disabled={updating}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                    Block Client
                  </button>
                ) : (
                  <button
                    onClick={handleUnblockClient}
                    disabled={updating}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Unblock Client
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Client Name */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Client Name</label>
              <p className="text-lg font-semibold text-gray-900">{client.name}</p>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Status</label>
              <div>
                <span
                  className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                    client.status === "ACTIVE"
                      ? "bg-green-100 text-green-800"
                      : client.status === "BLOCKED"
                      ? "bg-red-100 text-red-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {client.status || "ACTIVE"}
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
                <p className="text-gray-900">{client.contactEmail}</p>
              </div>
            </div>

            {/* Phone */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Phone Number</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <p className="text-gray-900">{client.contactPhone || "N/A"}</p>
              </div>
            </div>

            {/* Created At - if available */}
            {client.createdAt && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Created At</label>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-gray-900">{new Date(client.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            )}

            {/* Updated At - if available */}
            {client.updatedAt && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Last Updated</label>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <p className="text-gray-900">{new Date(client.updatedAt).toLocaleDateString()}</p>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 mt-8 pt-6 border-t border-gray-200">
            <button
              onClick={() => navigate("/clients")}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            >
              Back to Clients
            </button>
          </div>
        </div>
      </div>

      {/* Edit Client Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditForm({
            name: client?.name || "",
            contactEmail: client?.contactEmail || "",
            contactPhone: client?.contactPhone || "",
            status: client?.status || "ACTIVE"
          });
        }}
        title="Edit Client"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Client Name *
            </label>
            <input
              type="text"
              name="name"
              value={editForm.name}
              onChange={handleEditChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full border border-gray-300 px-3 py-2 rounded-lg bg-gray-100 cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                name: client?.name || "",
                contactEmail: client?.contactEmail || "",
                contactPhone: client?.contactPhone || "",
                status: client?.status || "ACTIVE"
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
              "Update Client"
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default ClientDetails;