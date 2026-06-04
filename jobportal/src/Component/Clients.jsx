import { useEffect, useState } from "react";
import api from "../apis/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function Clients() {
  const [clients, setClients] = useState([]);
  const [myClient, setMyClient] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contactEmail: "",
    contactPhone: ""
  });
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    contactEmail: "",
    contactPhone: "",
    status: ""
  });
  const [editFormErrors, setEditFormErrors] = useState({});
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [updatingClientId, setUpdatingClientId] = useState(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isClientUser = user?.role === "CLIENT_USER";

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [deleteModal, setDeleteModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  
  // State for edit confirmation after creation
  const [showEditConfirmation, setShowEditConfirmation] = useState(false);
  const [newlyCreatedClient, setNewlyCreatedClient] = useState(null);

  useEffect(() => {
    fetchClients();
  }, []);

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

  const fetchClients = async () => {
    try {
      if (isAdmin) {
        const res = await api.get("/clients");
        const sortedClients = res.data.sort((a, b) => {
          if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
          if (a.status !== "ACTIVE" && b.status === "ACTIVE") return 1;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
        setClients(sortedClients);
      } else if (isClientUser && user?.client?.id) {
        const res = await api.get(`/clients/${user.client.id}`);
        setMyClient(res.data);
        setEditForm({
          name: res.data.name,
          contactEmail: res.data.contactEmail,
          contactPhone: res.data.contactPhone,
          status: res.data.status
        });
      }
    } catch (err) {
      console.log("Error fetching clients:", err);
      if (err.response?.status === 401) {
        showToast("Session expired. Please login again.", "error");
        navigate("/login");
      } else if (err.response?.data?.error) {
        showToast(err.response.data.error, "error");
      } else {
        showToast("Failed to fetch clients", "error");
      }
    }
  };

  const handleBlockClient = async (clientId, clientName) => {
    setUpdatingClientId(clientId);
    try {
      const response = await api.put(`/clients/${clientId}/block`);
      if (response.data?.message) {
        setClients(prevClients => 
          prevClients.map(client => 
            client.id === clientId ? { ...client, status: "BLOCKED" } : client
          )
        );
        showToast(response.data.message || "Client blocked successfully ✅", "success");
      } else {
        showToast(response.data?.error || "Failed to block client", "error");
      }
    } catch (err) {
      console.error("Error blocking client:", err);
      showToast(err.response?.data?.error || "Error blocking client ❌", "error");
    } finally {
      setUpdatingClientId(null);
    }
  };

  const handleUnblockClient = async (clientId, clientName) => {
    setUpdatingClientId(clientId);
    try {
      const response = await api.put(`/clients/${clientId}/unblock`);
      if (response.data?.message) {
        setClients(prevClients => 
          prevClients.map(client => 
            client.id === clientId ? { ...client, status: "ACTIVE" } : client
          )
        );
        showToast(response.data.message || "Client unblocked successfully ✅", "success");
      } else {
        showToast(response.data?.error || "Failed to unblock client", "error");
      }
    } catch (err) {
      console.error("Error unblocking client:", err);
      showToast(err.response?.data?.error || "Error unblocking client ❌", "error");
    } finally {
      setUpdatingClientId(null);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (formErrors[e.target.name]) {
      setFormErrors({ ...formErrors, [e.target.name]: "" });
    }
  };

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
    if (editFormErrors[e.target.name]) {
      setEditFormErrors({ ...editFormErrors, [e.target.name]: "" });
    }
  };

  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const isValidPhone = (phone) => {
    const digitsOnly = phone.replace(/\D/g, '');
    return digitsOnly.length === 10;
  };

  const validateForm = () => {
    const errors = {};
    if (!form.name.trim()) errors.name = "Client name is required";
    if (!form.contactEmail.trim()) errors.contactEmail = "Email is required";
    else if (!isValidEmail(form.contactEmail)) errors.contactEmail = "Please enter a valid email address";
    if (!form.contactPhone.trim()) errors.contactPhone = "Phone number is required";
    else if (!isValidPhone(form.contactPhone)) {
      const digitsOnly = form.contactPhone.replace(/\D/g, '');
      errors.contactPhone = `Phone number must have exactly 10 digits (current: ${digitsOnly.length} digits)`;
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return Object.values(errors)[0];
    return null;
  };

  const validateEditForm = () => {
    const errors = {};
    if (!editForm.name.trim()) errors.name = "Client name is required";
    if (!editForm.contactEmail.trim()) errors.contactEmail = "Email is required";
    else if (!isValidEmail(editForm.contactEmail)) errors.contactEmail = "Please enter a valid email address";
    if (!editForm.contactPhone.trim()) errors.contactPhone = "Phone number is required";
    else if (!isValidPhone(editForm.contactPhone)) {
      const digitsOnly = editForm.contactPhone.replace(/\D/g, '');
      errors.contactPhone = `Phone number must have exactly 10 digits (current: ${digitsOnly.length} digits)`;
    }
    setEditFormErrors(errors);
    if (Object.keys(errors).length > 0) return Object.values(errors)[0];
    return null;
  };

  const hasEditFormChanged = () => {
    return (
      editForm.name !== myClient?.name ||
      editForm.contactEmail !== myClient?.contactEmail ||
      editForm.contactPhone !== myClient?.contactPhone ||
      editForm.status !== myClient?.status
    );
  };

  const handleSubmit = async () => {
    const errorMessage = validateForm();
    if (errorMessage) {
      showToast(errorMessage, "error");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/clients", { ...form, status: "ACTIVE" });
      console.log("API Response:", res.data);
      
      // Get the created client from response
      const createdClient = res.data;
      console.log("Created client:", createdClient);
      
      showToast(res.data.message || "Client created successfully ✅", "success");
      setShowForm(false);
      setForm({ name: "", contactEmail: "", contactPhone: "" });
      setFormErrors({});
      
      // Refresh the clients list
      await fetchClients();
      
      // Show edit confirmation modal after successful creation
      if (createdClient && createdClient.id) {
        console.log("Setting newlyCreatedClient:", createdClient);
        setNewlyCreatedClient(createdClient);
        setShowEditConfirmation(true);
      } else {
        console.error("No client data in response, trying to get from list");
        // If the response doesn't have the client data, try to get the last created client
        const listRes = await api.get("/clients");
        const lastClient = listRes.data[listRes.data.length - 1];
        if (lastClient) {
          setNewlyCreatedClient(lastClient);
          setShowEditConfirmation(true);
        }
      }
      
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error creating client ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

 const confirmDeleteClient = async () => {
  try {
    setUpdatingClientId(selectedClient.id);

    await api.delete(`/clients/${selectedClient.id}`);

    setClients(prev =>
      prev.filter(c => c.id !== selectedClient.id)
    );

    setDeleteModal(false);
    setSelectedClient(null);
    showToast("Client deleted successfully ✅", "success");

  } catch (err) {
    console.error(err);
    showToast("Failed to delete client ❌", "error");
  } finally {
    setUpdatingClientId(null);
  }
};

  const handleUpdate = async () => {
    const errorMessage = validateEditForm();
    if (errorMessage) {
      showToast(errorMessage, "error");
      return;
    }

    if (!hasEditFormChanged()) {
      showToast("No changes to update", "info");
      setIsEditing(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.put(`/clients/${user.client.id}`, editForm);
      showToast(res.data.message || "Client updated successfully ✅", "success");
      setIsEditing(false);
      fetchClients();
      window.dispatchEvent(new Event('profileUpdated'));
      localStorage.setItem('profileUpdatedTimestamp', Date.now().toString());
      window.dispatchEvent(new Event('refreshUser'));
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error updating client ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };
  
  // Handle edit from confirmation modal - Navigate to ClientDetails page with edit parameter
  const handleEditNewClient = () => {
    console.log("handleEditNewClient called");
    console.log("newlyCreatedClient:", newlyCreatedClient);
    
    // Close the confirmation modal
    setShowEditConfirmation(false);
    
    // Get the newly created client
    const client = newlyCreatedClient;
    
    if (client && client.id) {
      console.log("Navigating to:", `/clients/${client.id}?edit=true`);
      // Navigate to client details page with edit=true query parameter
      navigate(`/clients/${client.id}?edit=true`);
      
      // Clear the newly created client state
      setNewlyCreatedClient(null);
    } else {
      console.error("No client data available for editing");
      showToast("Error: Could not load client data for editing", "error");
    }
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
            <button onClick={() => setToast({ show: false, message: "", type: "success" })} className="flex-shrink-0 text-white hover:text-gray-200">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const filteredClients = clients.filter(client => {
    const matchesSearch = client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          client.contactEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          client.contactPhone.includes(searchTerm);
    const matchesStatus = statusFilter === "ALL" || client.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Admin View
  if (isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="p-8">
          <ToastNotification />
          
          <style jsx>{`
            @keyframes slideIn {
              from { transform: translateX(100%); opacity: 0; }
              to { transform: translateX(0); opacity: 1; }
            }
            .animate-slide-in { animation: slideIn 0.3s ease-out; }
            @keyframes fadeInUp {
              from { opacity: 0; transform: translateY(20px); }
              to { opacity: 1; transform: translateY(0); }
            }
            .fade-in-up { animation: fadeInUp 0.4s ease-out; }
          `}</style>

          {/* Header Section */}
          <div className="flex flex-col-2 lg:flex-row justify-between items-start lg:items-center gap-4 mb-8 fade-in-up">
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-800">Clients</h1>
                  <p className="text-sm text-gray-500">Manage and monitor all client accounts</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowForm(true)}
              className="group bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              <svg className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-semibold">Add Client</span>
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Clients</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{clients.length}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Active</p>
                  <p className="text-3xl font-bold text-green-600 mt-1">{clients.filter(c => c.status === "ACTIVE").length}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Blocked</p>
                  <p className="text-3xl font-bold text-red-600 mt-1">{clients.filter(c => c.status === "BLOCKED").length}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Inactive</p>
                  <p className="text-3xl font-bold text-gray-600 mt-1">{clients.filter(c => c.status === "INACTIVE").length}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
            <div className="p-5">
              <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      placeholder="Search by name, email or phone..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 hover:bg-white"
                    />
                  </div>
                </div>
                <div className="lg:w-64">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                      </svg>
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                    >
                      <option value="ALL">All Status</option>
                      <option value="ACTIVE">✅ Active</option>
                      <option value="BLOCKED">🔴 Blocked</option>
                      <option value="INACTIVE">⭕ Inactive</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>
                {(searchTerm || statusFilter !== "ALL") && (
                  <button
                    onClick={() => { setSearchTerm(""); setStatusFilter("ALL"); }}
                    className="px-5 py-2.5 text-gray-600 hover:text-white hover:bg-red-500 border border-gray-200 hover:border-red-500 rounded-xl transition-all flex items-center gap-2 group"
                  >
                    <svg className="w-4 h-4 group-hover:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span className="text-sm font-medium">Clear</span>
                  </button>
                )}
              </div>
              {filteredClients.length !== clients.length && (
                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <p className="text-sm text-gray-600">
                      Showing <span className="font-semibold text-blue-600">{filteredClients.length}</span> of{" "}
                      <span className="font-semibold text-gray-700">{clients.length}</span> clients
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Clients Grid */}
          {filteredClients.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center fade-in-up">
              <svg className="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="text-xl text-gray-500 mb-2">No clients found</p>
              <p className="text-sm text-gray-400">
                {searchTerm || statusFilter !== "ALL" 
                  ? "Try adjusting your search or filter criteria" 
                  : 'Click "Add Client" to create your first client'}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 fade-in-up" style={{ animationDelay: "0.3s" }}>
              {filteredClients.map((client) => (
                <div
                  key={client.id}
                  className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-blue-200"
                >
                  <div className="relative h-1">
                    <div className={`absolute inset-0 ${
                      client.status === "ACTIVE" ? "bg-gradient-to-r from-green-400 to-green-500" : 
                      client.status === "BLOCKED" ? "bg-gradient-to-r from-red-400 to-red-500" :
                      "bg-gradient-to-r from-gray-400 to-gray-500"
                    }`}></div>
                  </div>
                  
                  <div className="p-5 cursor-pointer" onClick={() => navigate(`/clients/${client.id}`)}>
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-gray-800 group-hover:text-blue-600 transition-colors">
                          {client.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <div className={`w-2 h-2 rounded-full ${
                            client.status === "ACTIVE" ? "bg-green-400 animate-pulse" :
                            client.status === "BLOCKED" ? "bg-red-400" : "bg-gray-400"
                          }`}></div>
                          <p className={`text-xs font-medium ${
                            client.status === "ACTIVE" ? "text-green-600" :
                            client.status === "BLOCKED" ? "text-red-600" : "text-gray-500"
                          }`}>
                            {client.status === "ACTIVE" ? "Active" : client.status === "BLOCKED" ? "Blocked" : "Inactive"}
                          </p>
                        </div>
                      </div>
                      <div className={`px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${
                        client.status === "ACTIVE" ? "bg-green-500 text-white" :
                        client.status === "BLOCKED" ? "bg-red-500 text-white" : "bg-gray-500 text-white"
                      }`}>
                        {client.status || "ACTIVE"}
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-blue-50 transition-all">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Email</p>
                          <p className="text-sm text-gray-800 font-medium truncate">{client.contactEmail}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-green-50 transition-all">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Phone</p>
                          <p className="text-sm text-gray-800 font-medium">{client.contactPhone}</p>
                        </div>
                      </div>
                    </div>

                    {client.createdAt && (
                      <div className="mt-3 pt-2">
                        <p className="text-xs text-gray-400 flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          Joined {new Date(client.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedClient(client);
                        setDeleteModal(true);
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 text-red-600 hover:text-white hover:bg-red-500 rounded-lg transition-all duration-200 text-sm font-medium"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7L5 7M10 11V17M14 11V17M6 7L7 19C7 20.1046 7.89543 21 9 21H15C16.1046 21 17 20.1046 17 19L18 7M9 7V5C9 3.89543 9.89543 3 11 3H13C14.1046 3 15 3.89543 15 5V7" />
                      </svg>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Client Modal */}
          <Modal isOpen={showForm} onClose={() => { setShowForm(false); setForm({ name: "", contactEmail: "", contactPhone: "" }); setFormErrors({}); }} title="Add New Client">
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Client Name <span className="text-red-500">*</span></label>
                <input type="text" name="name" placeholder="Enter client name" value={form.name} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${formErrors.name ? "border-red-500" : "border-gray-300"}`} autoFocus />
                {formErrors.name && <p className="text-red-500 text-xs mt-1.5">{formErrors.name}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email Address <span className="text-red-500">*</span></label>
                <input type="email" name="contactEmail" placeholder="Enter email address" value={form.contactEmail} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${formErrors.contactEmail ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.contactEmail && <p className="text-red-500 text-xs mt-1.5">{formErrors.contactEmail}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
                <input type="tel" name="contactPhone" placeholder="Enter 10-digit phone number" value={form.contactPhone} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${formErrors.contactPhone ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.contactPhone && <p className="text-red-500 text-xs mt-1.5">{formErrors.contactPhone}</p>}
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-gray-100">
              <button onClick={() => { setShowForm(false); setForm({ name: "", contactEmail: "", contactPhone: "" }); setFormErrors({}); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium" disabled={loading}>Cancel</button>
              <button onClick={handleSubmit} disabled={loading} className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-medium shadow-md disabled:opacity-50">
                {loading ? <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg> Creating...</span> : "Create Client"}
              </button>
            </div>
          </Modal>
          
          {/* Edit Confirmation Modal */}
          {showEditConfirmation && newlyCreatedClient && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-bold text-gray-800">Client Created Successfully!</h2>
                </div>
                
                <p className="text-gray-600 mb-6">
                  Client <span className="font-semibold">{newlyCreatedClient.name}</span> has been created.
                  <br />
                  Would you like to edit the client details now?
                </p>
                
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => {
                      setShowEditConfirmation(false);
                      setNewlyCreatedClient(null);
                    }}
                    className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium"
                  >
                    No, Thanks
                  </button>
                  <button
                    onClick={handleEditNewClient}
                    className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-medium shadow-md"
                  >
                    Yes, Edit Now
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        {deleteModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl">
              <h2 className="text-lg font-bold text-gray-800 mb-2">Delete Client</h2>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete
                <span className="font-semibold"> {selectedClient?.name}</span>?
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setDeleteModal(false);
                    setSelectedClient(null);
                  }}
                  className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteClient}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Client User View
  if (isClientUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="p-8">
          <ToastNotification />
          
          <div className="max-w-4xl mx-auto fade-in-up">
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-800">My Profile</h1>
                  <p className="text-sm text-gray-500">View and manage your client information</p>
                </div>
              </div>
            </div>

            {!myClient ? (
              <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-500">Loading profile...</p>
              </div>
            ) : isEditing ? (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-xl font-semibold text-gray-800 mb-6">Edit Profile</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Client Name *</label>
                    <input type="text" name="name" value={editForm.name} onChange={handleEditChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    {editFormErrors.name && <p className="text-red-500 text-xs mt-1">{editFormErrors.name}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
                    <input type="email" name="contactEmail" value={editForm.contactEmail} onChange={handleEditChange} disabled className="w-full border border-gray-300 px-4 py-2.5 rounded-xl bg-gray-100 cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number *</label>
                    <input type="tel" name="contactPhone" value={editForm.contactPhone} onChange={handleEditChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    {editFormErrors.contactPhone && <p className="text-red-500 text-xs mt-1">{editFormErrors.contactPhone}</p>}
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button onClick={handleUpdate} disabled={loading} className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-medium shadow-md">Save Changes</button>
                    <button onClick={() => { setIsEditing(false); setEditFormErrors({}); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium">Cancel</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-6 py-5">
                  <h2 className="text-xl font-semibold text-gray-800">{myClient.name}</h2>
                  <p className="text-gray-500 text-sm mt-1">Client ID: {myClient.id}</p>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="text-sm font-medium text-gray-500">Status</label>
                      <div className="mt-1">
                        <span className={`inline-flex px-3 py-1 rounded-lg text-sm font-semibold ${myClient.status === "ACTIVE" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {myClient.status}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-500">Email Address</label>
                      <div className="flex items-center gap-2 mt-1">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <p className="text-gray-900">{myClient.contactEmail}</p>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-500">Phone Number</label>
                      <div className="flex items-center gap-2 mt-1">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        <p className="text-gray-900">{myClient.contactPhone}</p>
                      </div>
                    </div>
                    {myClient.createdAt && (
                      <div>
                        <label className="text-sm font-medium text-gray-500">Member Since</label>
                        <p className="text-gray-900 mt-1">{new Date(myClient.createdAt).toLocaleDateString()}</p>
                      </div>
                    )}
                  </div>
                  <div className="mt-8 pt-6 border-t border-gray-100">
                    <button onClick={() => setIsEditing(true)} className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-medium shadow-md">Edit Profile</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-xl">
        You don't have permission to view clients.
      </div>
    </div>
  );
}

export default Clients;