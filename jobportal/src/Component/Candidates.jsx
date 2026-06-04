import { useEffect, useState } from "react";
import api from "../apis/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function Candidates() {
  const [candidates, setCandidates] = useState([]);
  const [allCandidates, setAllCandidates] = useState([]);
  const [partners, setPartners] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [updatingCandidateId, setUpdatingCandidateId] = useState(null);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [formErrors, setFormErrors] = useState({});
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    dob: "",
    nationality: "",
    passportNumber: "",
    partnerId: ""
  });
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [deleteCandidateModal, setDeleteCandidateModal] = useState(false);
  const [selectedCandidatee, setSelectedCandidatee] = useState(null);


  useEffect(() => {
    fetchCandidates();
    if (isAdmin) {
      fetchPartners();
    }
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

  // Validation functions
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
    
    if (!form.fullName.trim()) {
      errors.fullName = "Full name is required";
    }
    
    if (!form.email.trim()) {
      errors.email = "Email is required";
    } else if (!isValidEmail(form.email)) {
      errors.email = "Please enter a valid email address (e.g., name@example.com)";
    }
    
    if (!form.phone.trim()) {
      errors.phone = "Phone number is required";
    } else if (!isValidPhone(form.phone)) {
      const digitsOnly = form.phone.replace(/\D/g, '');
      errors.phone = `Phone number must have exactly 10 digits (current: ${digitsOnly.length} digits)`;
    }
    
    if (isAdmin && !form.partnerId) {
      errors.partnerId = "Please select a partner";
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

 const confirmDeleteCandidate = async () => {
  try {
    setUpdatingCandidateId(selectedCandidatee.id);

    const res = await api.delete(
      `/candidate/${selectedCandidatee.id}`
    );

    setCandidates(prev =>
      prev.filter(c => c.id !== selectedCandidatee.id)
    );

    setDeleteCandidateModal(false);
    setSelectedCandidatee(null);

    showToast(
      res.data.message || "Candidate deleted successfully ✅",
      "success"
    );

  } catch (err) {

    setDeleteCandidateModal(false);

    showToast(
      "Cannot delete candidate because applications are linked to this candidate.",
      "error"
    );

  } finally {
    setUpdatingCandidateId(null);
  }
};

  // Block Candidate
  const handleBlockCandidate = async (candidateId, candidateName) => {
    setUpdatingCandidateId(candidateId);
    try {
      const response = await api.put(`/candidate/${candidateId}/block`);
      
      if (response.data?.message) {
        setCandidates(prevCandidates => 
          prevCandidates.map(candidate => 
            candidate.id === candidateId ? { ...candidate, status: "BLOCKED" } : candidate
          )
        );
        showToast(response.data.message || "Candidate blocked successfully ✅", "success");
      } else {
        showToast(response.data?.error || "Failed to block candidate", "error");
      }
    } catch (err) {
      console.error("Error blocking candidate:", err);
      showToast(err.response?.data?.error || "Error blocking candidate ❌", "error");
    } finally {
      setUpdatingCandidateId(null);
    }
  };

  // Unblock Candidate
  const handleUnblockCandidate = async (candidateId, candidateName) => {
    setUpdatingCandidateId(candidateId);
    try {
      const response = await api.put(`/candidate/${candidateId}/unblock`);
      
      if (response.data?.message) {
        setCandidates(prevCandidates => 
          prevCandidates.map(candidate => 
            candidate.id === candidateId ? { ...candidate, status: "ACTIVE" } : candidate
          )
        );
        showToast(response.data.message || "Candidate unblocked successfully ✅", "success");
      } else {
        showToast(response.data?.error || "Failed to unblock candidate", "error");
      }
    } catch (err) {
      console.error("Error unblocking candidate:", err);
      showToast(err.response?.data?.error || "Error unblocking candidate ❌", "error");
    } finally {
      setUpdatingCandidateId(null);
    }
  };

  const fetchCandidates = async () => {
  try {
    let candidatesData = [];
    
    if (isAdmin) {
      const res = await api.get("/candidate");
      candidatesData = parseResponseData(res.data);
      console.log(`Admin loaded ${candidatesData.length} candidates`);
      setCandidates(candidatesData);
      
    } else if (isPartner && user?.partner?.id) {
      console.log("Fetching candidates for partner ID:", user.partner.id);
      const res = await api.get("/candidate");
      const allCandidatesData = parseResponseData(res.data);
      candidatesData = allCandidatesData.filter(
        candidate => candidate.createdByPartner?.id === user.partner.id
      );
      console.log(`Filtered to ${candidatesData.length} candidates for partner ${user.partner.name}`);
      setCandidates(candidatesData);
      
    } else if (isClient && user?.client?.id) {
      const clientId = user.client.id;
      const jobsRes = await api.get(`/clients/${clientId}/jobs`);
      const jobsData = parseResponseData(jobsRes.data);
      const jobIds = jobsData.map(job => job.id);
      
      if (jobIds.length > 0) {
        const applicationsRes = await api.get("/apply");
        const allApplications = parseResponseData(applicationsRes.data);
        const clientApplications = allApplications.filter(app => jobIds.includes(app.job?.id));
        
        const candidateMap = new Map();
        clientApplications.forEach(app => {
          if (app.candidate && !candidateMap.has(app.candidate.id)) {
            candidateMap.set(app.candidate.id, {
              ...app.candidate,
              appliedJob: app.job?.title,
              applicationStatus: app.status,
              applicationDate: app.appliedAt
            });
          }
        });
        candidatesData = Array.from(candidateMap.values());
        console.log(`Client loaded ${candidatesData.length} candidates`);
        setCandidates(candidatesData);
      } else {
        setCandidates([]);
      }
    }
    
  } catch (err) {
    console.log("Error fetching candidates:", err);
    showToast("Failed to fetch candidates", "error");
    setCandidates([]);
  }
};

  const parseResponseData = (data) => {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.content)) return data.content;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && typeof data === 'object') {
      for (const key in data) {
        if (Array.isArray(data[key])) return data[key];
      }
    }
    return [];
  };

  const fetchPartners = async () => {
    try {
      const res = await api.get("/partners");
      let partnersData = parseResponseData(res.data);
      partnersData = partnersData.filter(partner => partner.status !== "BLOCKED");
      setPartners(partnersData);
      console.log(`Loaded ${partnersData.length} active partners`);
    } catch (err) {
      console.log("Error fetching partners:", err);
      setPartners([]);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (formErrors[e.target.name]) {
      setFormErrors({ ...formErrors, [e.target.name]: "" });
    }
  };

  const resetForm = () => {
    setForm({
      fullName: "",
      email: "",
      phone: "",
      dob: "",
      nationality: "",
      passportNumber: "",
      partnerId: ""
    });
    setFormErrors({});
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      showToast("Please fix the errors in the form", "error");
      return;
    }

    setLoading(true);
    try {
      const requestData = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        nationality: form.nationality || "",
        passportNumber: form.passportNumber || ""
      };
      if (form.dob) requestData.dob = form.dob;
      if (isAdmin && form.partnerId) requestData.partnerId = form.partnerId;

      const res = await api.post("/candidate", requestData);

      if (res.data.message) {
        showToast(res.data.message || "Candidate created successfully ✅", "success");
        setShowForm(false);
        resetForm();
        await fetchCandidates();
      } else if (res.data.error) {
        showToast(res.data.error, "error");
      }
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error creating candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (candidate) => {
    setSelectedCandidate(candidate);
    setForm({
      fullName: candidate.fullName || "",
      email: candidate.email || "",
      phone: candidate.phoneNormalized || "",
      dob: candidate.dob || "",
      nationality: candidate.nationality || "",
      passportNumber: candidate.passportNumber || "",
      partnerId: candidate.createdByPartner?.id || ""
    });
    setFormErrors({});
    setShowEditForm(true);
  };

  const hasEditFormChanged = () => {
    return (
      form.fullName !== (selectedCandidate?.fullName || "") ||
      form.email !== (selectedCandidate?.email || "") ||
      form.phone !== (selectedCandidate?.phoneNormalized || "") ||
      form.dob !== (selectedCandidate?.dob || "") ||
      form.nationality !== (selectedCandidate?.nationality || "") ||
      form.passportNumber !== (selectedCandidate?.passportNumber || "")
    );
  };

  const handleUpdate = async () => {
    if (!validateForm()) {
      showToast("Please fix the errors in the form", "error");
      return;
    }

    if (!hasEditFormChanged()) {
      showToast("No changes to update", "info");
      setShowEditForm(false);
      setSelectedCandidate(null);
      resetForm();
      return;
    }

    setLoading(true);
    try {
      const requestData = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        nationality: form.nationality,
        passportNumber: form.passportNumber
      };
      if (form.dob) requestData.dob = form.dob;

      const res = await api.put(`/candidate/${selectedCandidate.id}`, requestData);
      showToast(res.data.message || "Candidate updated successfully ✅", "success");
      setShowEditForm(false);
      setSelectedCandidate(null);
      resetForm();
      fetchCandidates();
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error updating candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

 const handleDeleteCandidate = async (candidateId) => {
  try {
    setUpdatingCandidateId(candidateId);

    const res = await api.delete(`/candidate/${candidateId}`);

    if (res.data.success) {
      setCandidates(prev =>
        prev.filter(c => c.id !== candidateId)
      );
    }

    setMessage(res.data.message);
    setShowMessage(true);

  } catch (err) {

  setMessage(
    "Unable to delete candidate. Please remove related applications first."
  );

  setShowMessage(true);

} finally {
    setUpdatingCandidateId(null);
  }
};

  const getStatusColor = (status) => {
    const colors = {
      ACTIVE: "bg-green-100 text-green-800",
      INACTIVE: "bg-red-100 text-red-800",
      BLOCKED: "bg-red-100 text-red-800",
      APPLIED: "bg-purple-100 text-purple-800",
      PENDING: "bg-yellow-100 text-yellow-800",
      APPROVED: "bg-green-100 text-green-800",
      REJECTED: "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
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

  const filteredCandidates = candidates.filter(candidate => {
    const candidateName = candidate.fullName || candidate.name || "";
    const candidateEmail = candidate.email || "";
    const candidatePhone = candidate.phoneNormalized || candidate.phone || "";
    const candidateNationality = candidate.nationality || "";
    const appliedJob = candidate.appliedJob || "";
    
    const matchesSearch = candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          candidateEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          candidatePhone.includes(searchTerm) ||
                          candidateNationality.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          appliedJob.toLowerCase().includes(searchTerm.toLowerCase());
    
    const candidateStatus = candidate.status || candidate.applicationStatus || "ACTIVE";
    const matchesStatus = statusFilter === "ALL" || candidateStatus === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const canAddCandidate = isAdmin || isPartner;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="p-8">
        <ToastNotification />
        
        <style>{`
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

        {/* Header - PURPLE THEME */}
        <div className="flex flex-col-2 lg:flex-row justify-between items-start lg:items-center gap-4 mb-8 fade-in-up">
          <div className="relative">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Candidates</h1>
                <p className="text-sm text-gray-500">Manage and monitor all candidate profiles</p>
              </div>
            </div>
          </div>

          {canAddCandidate && (
            <button
              onClick={() => { resetForm(); setShowForm(true); }}
              className="group bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              <svg className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-semibold">Add Candidate</span>
            </button>
          )}
        </div>

        {/* Stats Cards - PURPLE THEME */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Total Candidates</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{candidates.length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Active</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{candidates.filter(c => c.status === "ACTIVE").length}</p>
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
                <p className="text-3xl font-bold text-red-600 mt-1">{candidates.filter(c => c.status === "BLOCKED").length}</p>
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
                <p className="text-sm text-gray-500 font-medium">Applied Jobs</p>
                <p className="text-3xl font-bold text-purple-600 mt-1">{candidates.filter(c => c.appliedJob).length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar - PURPLE THEME */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
          <div className="p-5">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1">
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400 group-focus-within:text-purple-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search by name, email, phone, nationality or job..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all bg-gray-50 hover:bg-white"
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
                    className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Status</option>
                    <option value="ACTIVE">🟢 Active</option>
                    <option value="BLOCKED">🔴 Blocked</option>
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
            {filteredCandidates.length !== candidates.length && (
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
                  <p className="text-sm text-gray-600">
                    Showing <span className="font-semibold text-purple-600">{filteredCandidates.length}</span> of{" "}
                    <span className="font-semibold text-gray-700">{candidates.length}</span> candidates
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Candidates Grid */}
        {filteredCandidates.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center fade-in-up">
            <svg className="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <p className="text-xl text-gray-500 mb-2">No candidates found</p>
            <p className="text-sm text-gray-400">
              {searchTerm || statusFilter !== "ALL" 
                ? "Try adjusting your search or filter criteria" 
                : canAddCandidate 
                  ? 'Click "Add Candidate" to create your first candidate'
                  : "Candidates who apply to your jobs will appear here"}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 fade-in-up" style={{ animationDelay: "0.3s" }}>
            {filteredCandidates.map((candidate) => (
              <div
                key={candidate.id}
                className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-purple-200"
              >
                <div className="relative h-1">
                  <div className={`absolute inset-0 ${
                    candidate.status === "ACTIVE" ? "bg-gradient-to-r from-green-400 to-green-500" : 
                    candidate.status === "BLOCKED" ? "bg-gradient-to-r from-red-400 to-red-500" :
                    "bg-gradient-to-r from-purple-400 to-purple-500"
                  }`}></div>
                </div>
                
                <div className="p-5 cursor-pointer" onClick={() => navigate(`/candidates/${candidate.id}`)}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg text-gray-800 group-hover:text-purple-600 transition-colors">
                        {candidate.fullName || candidate.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <div className={`w-2 h-2 rounded-full ${
                          candidate.status === "ACTIVE" ? "bg-green-400 animate-pulse" :
                          candidate.status === "BLOCKED" ? "bg-red-400" : "bg-purple-400"
                        }`}></div>
                        <p className={`text-xs font-medium ${
                          candidate.status === "ACTIVE" ? "text-green-600" :
                          candidate.status === "BLOCKED" ? "text-red-600" : "text-purple-600"
                        }`}>
                          {candidate.status === "ACTIVE" ? "Active" : candidate.status === "BLOCKED" ? "Blocked" : "Inactive"}
                        </p>
                      </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${
                      candidate.status === "ACTIVE" ? "bg-green-500 text-white" :
                      candidate.status === "BLOCKED" ? "bg-red-500 text-white" : "bg-purple-500 text-white"
                    }`}>
                      {candidate.status || "ACTIVE"}
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-purple-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Email</p>
                        <p className="text-sm text-gray-800 font-medium truncate">{candidate.email}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-purple-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Phone</p>
                        <p className="text-sm text-gray-800 font-medium">{candidate.phoneNormalized || "N/A"}</p>
                      </div>
                    </div>
                  </div>

                  {candidate.nationality && (
                    <div className="mt-3 pt-2">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {candidate.nationality}
                      </p>
                    </div>
                  )}

                  {candidate.appliedJob && (
                    <div className="mt-2">
                      <p className="text-xs text-purple-600 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        Applied for: {candidate.appliedJob}
                      </p>
                    </div>
                  )}
                </div>
                
                {/* Block/Unblock Button */}
                {(isAdmin || isPartner) && (
                 <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">

  <button
    onClick={(e) => {
      e.stopPropagation();
      setSelectedCandidatee(candidate);
      setDeleteCandidateModal(true);
    }}
    disabled={updatingCandidateId === candidate.id}
    className="flex items-center gap-2 px-3 py-1.5 text-red-600 hover:text-white hover:bg-red-500 rounded-lg transition-all duration-200 text-sm font-medium group/delete"
  >
    {updatingCandidateId === candidate.id ? (
      <svg
        className="animate-spin h-3.5 w-3.5"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </svg>
    ) : (
      <>
        <svg
          className="w-3.5 h-3.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 7L5 7M10 11V17M14 11V17M6 7L7 19C7 20.1046 7.89543 21 9 21H15C16.1046 21 17 20.1046 17 19L18 7M9 7V5C9 3.89543 9.89543 3 11 3H13C14.1046 3 15 3.89543 15 5V7"
          />
        </svg>
        Delete
      </>
    )}
  </button>

</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Add Candidate Modal - PURPLE THEME */}
        {canAddCandidate && (
          <Modal isOpen={showForm} onClose={() => { setShowForm(false); resetForm(); }} title="Add New Candidate">
            <div className="space-y-5">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Partner <span className="text-red-500">*</span></label>
                  <select
                    name="partnerId"
                    value={form.partnerId}
                    onChange={handleChange}
                    className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.partnerId ? "border-red-500" : "border-gray-300"}`}
                  >
                    <option value="">-- Select Partner --</option>
                    {partners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name} ({partner.contactEmail})
                      </option>
                    ))}
                  </select>
                  {formErrors.partnerId && <p className="text-red-500 text-xs mt-1.5">{formErrors.partnerId}</p>}
                </div>
              )}

              {isPartner && user?.partner && (
                <div className="bg-purple-50 p-3 rounded-xl">
                  <p className="text-sm text-purple-700">Creating candidate for: <strong>{user.partner.name}</strong></p>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Full Name <span className="text-red-500">*</span></label>
                <input type="text" name="fullName" placeholder="Enter full name" value={form.fullName} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.fullName ? "border-red-500" : "border-gray-300"}`} autoFocus />
                {formErrors.fullName && <p className="text-red-500 text-xs mt-1.5">{formErrors.fullName}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email Address <span className="text-red-500">*</span></label>
                <input type="email" name="email" placeholder="Enter email address" value={form.email} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.email ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.email && <p className="text-red-500 text-xs mt-1.5">{formErrors.email}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
                <input type="tel" name="phone" placeholder="Enter 10-digit phone number" value={form.phone} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.phone ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.phone && <p className="text-red-500 text-xs mt-1.5">{formErrors.phone}</p>}
                <p className="text-gray-400 text-xs mt-1.5">Exactly 10 digits required</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Date of Birth</label>
                <input type="date" name="dob" value={form.dob} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Nationality</label>
                <input type="text" name="nationality" placeholder="Enter nationality" value={form.nationality} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Passport Number</label>
                <input type="text" name="passportNumber" placeholder="Enter passport number" value={form.passportNumber} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-gray-100">
              <button onClick={() => { setShowForm(false); resetForm(); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium" disabled={loading}>Cancel</button>
              <button onClick={handleSubmit} disabled={loading} className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all font-medium shadow-md disabled:opacity-50">
                {loading ? <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg> Creating...</span> : "Create Candidate"}
              </button>
            </div>
          </Modal>
        )}

        {/* Edit Candidate Modal - PURPLE THEME */}
        {(isAdmin || isPartner) && (
          <Modal isOpen={showEditForm} onClose={() => { setShowEditForm(false); setSelectedCandidate(null); resetForm(); }} title="Edit Candidate">
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Full Name <span className="text-red-500">*</span></label>
                <input type="text" name="fullName" value={form.fullName} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.fullName ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.fullName && <p className="text-red-500 text-xs mt-1.5">{formErrors.fullName}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email Address <span className="text-red-500">*</span></label>
                <input type="email" name="email" value={form.email} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.email ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.email && <p className="text-red-500 text-xs mt-1.5">{formErrors.email}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
                <input type="tel" name="phone" value={form.phone} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${formErrors.phone ? "border-red-500" : "border-gray-300"}`} />
                {formErrors.phone && <p className="text-red-500 text-xs mt-1.5">{formErrors.phone}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Date of Birth</label>
                <input type="date" name="dob" value={form.dob} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Nationality</label>
                <input type="text" name="nationality" value={form.nationality} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Passport Number</label>
                <input type="text" name="passportNumber" value={form.passportNumber} onChange={handleChange} className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-gray-100">
              <button onClick={() => { setShowEditForm(false); setSelectedCandidate(null); resetForm(); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium" disabled={loading}>Cancel</button>
              <button onClick={handleUpdate} disabled={loading} className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all font-medium shadow-md disabled:opacity-50">
                {loading ? "Updating..." : "Update Candidate"}
              </button>
            </div>
          </Modal>
        )}
      </div>
      {deleteCandidateModal && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

    <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl">

      <h2 className="text-lg font-bold mb-2">
        Delete Candidate
      </h2>

      <p className="text-gray-600 mb-6">
        Are you sure you want to delete
        <strong>
          {" "}
          {selectedCandidatee?.fullName ||
            selectedCandidatee?.name}
        </strong>
        ?
      </p>

      <div className="flex justify-end gap-2">

        <button
          onClick={() => {
            setDeleteCandidateModal(false);
            setSelectedCandidatee(null);
          }}
          className="px-4 py-2 bg-gray-300 rounded"
        >
          Cancel
        </button>

        <button
          onClick={confirmDeleteCandidate}
          className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded"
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

export default Candidates;