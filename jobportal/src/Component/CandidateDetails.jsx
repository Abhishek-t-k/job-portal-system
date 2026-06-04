import { useEffect, useState } from "react";
import api from "../apis/api";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function CandidateDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidate, setCandidate] = useState(null);
  const [candidateApplications, setCandidateApplications] = useState([]);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [applying, setApplying] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [updatingCandidate, setUpdatingCandidate] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [formErrors, setFormErrors] = useState({});
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    dob: "",
    nationality: "",
    passportNumber: ""
  });
  const { user } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  useEffect(() => {
    fetchCandidate();
    fetchCandidateApplications();
    loadJobsForUser();
    if (isAdmin) {
      fetchPartners();
    }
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
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Check if form has changes
  const hasFormChanged = () => {
    return (
      form.fullName !== (candidate?.fullName || "") ||
      form.email !== (candidate?.email || "") ||
      form.phone !== (candidate?.phoneNormalized || "") ||
      form.dob !== (candidate?.dob || "") ||
      form.nationality !== (candidate?.nationality || "") ||
      form.passportNumber !== (candidate?.passportNumber || "")
    );
  };

  const fetchCandidate = async () => {
    try {
      const res = await api.get(`/candidate/${id}`);
      setCandidate(res.data);
      setForm({
        fullName: res.data.fullName || "",
        email: res.data.email || "",
        phone: res.data.phoneNormalized || "",
        dob: res.data.dob || "",
        nationality: res.data.nationality || "",
        passportNumber: res.data.passportNumber || ""
      });
    } catch (err) {
      console.log(err);
      showToast("Failed to load candidate details", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchCandidateApplications = async () => {
    try {
      let candidateApps = [];
      
      if (isAdmin) {
        const res = await api.get("/apply");
        const allApplications = res.data || [];
        candidateApps = allApplications.filter(app => app.candidate?.id === id);
      } 
      else if (isPartner && user?.partner?.id) {
        const partnerId = user.partner.id;
        
        const jobsRes = await api.get(`/partners/${partnerId}/jobs`);
        const assignedJobs = jobsRes.data?.AssignedJob || [];
        const assignedJobIds = new Set(assignedJobs.map(job => job.id));
        
        const res = await api.get("/apply");
        const allApplications = res.data || [];
        
        candidateApps = allApplications.filter(app => 
          app.candidate?.id === id && assignedJobIds.has(app.job?.id)
        );
      }
      else if (isClient && user?.client?.id) {
        const clientJobsRes = await api.get(`/clients/${user.client.id}/jobs`);
        const clientJobs = clientJobsRes.data || [];
        const jobIds = clientJobs.map(job => job.id);
        
        const allAppsRes = await api.get("/apply");
        const allApplications = allAppsRes.data || [];
        candidateApps = allApplications.filter(app => 
          app.candidate?.id === id && jobIds.includes(app.job?.id)
        );
      }
      
      setCandidateApplications(candidateApps);
    } catch (err) {
      console.log("Error fetching applications:", err);
      setCandidateApplications([]);
    }
  };

  const loadJobsForUser = async () => {
    try {
      let jobsData = [];
      
      if (isAdmin) {
        const res = await api.get("/jobs");
        jobsData = Array.isArray(res.data) ? res.data : (res.data?.content || []);
        console.log("Admin loaded jobs:", jobsData.length);
      } 
      else if (isPartner && user?.partner?.id) {
        const res = await api.get(`/partners/${user.partner.id}/jobs`);
        let rawJobs = res.data?.AssignedJob || [];
        console.log("Partner raw jobs:", rawJobs);
        
        const jobsWithStatus = await Promise.all(
          rawJobs.map(async (job) => {
            try {
              const jobDetails = await api.get(`/jobs/${job.id}`);
              return {
                ...job,
                status: jobDetails.data.status || "OPEN",
                vacancyCount: jobDetails.data.vacancyCount || job.vacancy,
                clientName: jobDetails.data.clientName || "No Client Assigned"
              };
            } catch (err) {
              console.error(`Error fetching details for job ${job.id}:`, err);
              return {
                ...job,
                status: "OPEN",
                clientName: "No Client Assigned"
              };
            }
          })
        );
        
        jobsData = jobsWithStatus;
        console.log("Partner loaded jobs with status:", jobsData.map(j => ({ title: j.title, status: j.status })));
      } 
      else if (isClient && user?.client?.id) {
        const res = await api.get(`/clients/${user.client.id}/jobs`);
        jobsData = Array.isArray(res.data) ? res.data : (res.data?.content || []);
        console.log("Client loaded jobs:", jobsData.length);
      }
      
      setAvailableJobs(jobsData);
    } catch (err) {
      console.log("Error loading jobs:", err);
      setAvailableJobs([]);
    }
  };

  const fetchPartners = async () => {
    try {
      const res = await api.get("/partners");
      setPartners(res.data || []);
    } catch (err) {
      console.log("Error fetching partners:", err);
      setPartners([]);
    }
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
    if (formErrors[e.target.name]) {
      setFormErrors({
        ...formErrors,
        [e.target.name]: ""
      });
    }
  };

  const handleUpdate = async () => {
    if (!hasFormChanged()) {
      showToast("No changes to update", "info");
      setShowEditForm(false);
      return;
    }

    if (!validateForm()) {
      showToast("Please fix the errors in the form", "error");
      return;
    }

    setUpdateLoading(true);
    try {
      const requestData = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        nationality: form.nationality,
        passportNumber: form.passportNumber
      };
      if (form.dob) requestData.dob = form.dob;

      const res = await api.put(`/candidate/update/${id}`, requestData);
      
      showToast(res.data.message || "Candidate updated successfully ✅", "success");
      setShowEditForm(false);
      fetchCandidate();
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || "Error updating candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdateLoading(false);
    }
  };

  // Block Candidate (For Admin and Partner)
  const handleBlockCandidate = async () => {
    
    
    setUpdatingCandidate(true);
    try {
      const res = await api.put(`/candidate/${id}/block`);
      showToast(res.data.message || "Candidate blocked successfully ✅", "success");
      fetchCandidate();
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || "Error blocking candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdatingCandidate(false);
    }
  };

  // Unblock Candidate (For Admin and Partner)
  const handleUnblockCandidate = async () => {
    
    
    setUpdatingCandidate(true);
    try {
      const res = await api.put(`/candidate/${id}/unblock`);
      showToast(res.data.message || "Candidate unblocked successfully ✅", "success");
      fetchCandidate();
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || "Error unblocking candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdatingCandidate(false);
    }
  };

  const getAvailableJobsForDropdown = () => {
    console.log("=== getAvailableJobsForDropdown Debug ===");
    console.log("Available jobs count:", availableJobs.length);
    console.log("User role:", user?.role);
    
    if (!availableJobs.length) {
      console.log("No available jobs loaded");
      return [];
    }
    
    const appliedJobIds = new Set();
    if (candidateApplications && candidateApplications.length > 0) {
      candidateApplications.forEach(app => {
        if (app.job && app.job.id) {
          appliedJobIds.add(app.job.id);
        }
      });
    }
    
    // For partners: Show all jobs that are NOT CLOSED and NOT already applied
    if (isPartner) {
      const availableJobsList = availableJobs.filter(job => {
        const isClosed = job.status === "CLOSED";
        const notApplied = !appliedJobIds.has(job.id);
        return !isClosed && notApplied;
      });
      return availableJobsList;
    }
    
    // For admin: Show active jobs with vacancies
    const availableJobsList = availableJobs.filter(job => {
      const isClosed = job.status === "CLOSED";
      const isActive = job.status === "ACTIVE" || job.status === "OPEN";
      const vacancyCount = job.vacancyCount || job.vacancy || 0;
      const hasVacancies = vacancyCount > 0;
      const notApplied = !appliedJobIds.has(job.id);
      
      return isActive && hasVacancies && notApplied && !isClosed;
    });
    
    return availableJobsList;
  };

  const handleApply = async () => {
    // Check if candidate is blocked
    if (candidate?.status === "BLOCKED") {
      showToast("This candidate is blocked and cannot apply for jobs", "error");
      return;
    }

    if (!selectedJobId) {
      showToast("Please select a job", "error");
      return;
    }

    setApplying(true);
    try {
      const requestData = {
        candidateId: id,
        jobId: selectedJobId
      };

      if (isAdmin && candidate?.createdByPartner?.id) {
        requestData.partnerId = candidate.createdByPartner.id;
      }

      const res = await api.post("/apply", requestData);

      showToast(res.data.message || "Application submitted successfully ✅", "success");
      setShowApplyModal(false);
      setSelectedJobId("");
      fetchCandidateApplications();

    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error applying for job ❌";
      showToast(errorMsg, "error");
    } finally {
      setApplying(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedPartnerId) {
      showToast("Please select a partner", "error");
      return;
    }

    setAssigning(true);
    try {
      const res = await api.post(`/candidate/${id}/assign`, {
        partnerId: selectedPartnerId
      });

      showToast(res.data.message || "Candidate assigned successfully ✅", "success");
      setShowAssignModal(false);
      setSelectedPartnerId("");
      fetchCandidate();

    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || "Error assigning candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setAssigning(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      ACTIVE: "bg-green-100 text-green-800",
      INACTIVE: "bg-red-100 text-red-800",
      BLOCKED: "bg-red-100 text-red-800",
      APPLIED: "bg-blue-100 text-blue-800",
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
            <p className="text-gray-600">Loading candidate details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="p-6">
        <ToastNotification />
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Candidate not found
        </div>
      </div>
    );
  }

  const availableJobsList = getAvailableJobsForDropdown();
  const isCandidateBlocked = candidate?.status === "BLOCKED";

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
          onClick={() => navigate("/candidates")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Candidates
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{candidate.fullName}</h2>
              <p className="text-gray-600 mt-1">Candidate Details</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <button
                  onClick={() => setShowAssignModal(true)}
                  className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                  Assign to Partner
                </button>
              )}
              
              {/* Apply for Job - Disabled if candidate is blocked */}
              {(isAdmin || isPartner) && (
                <button
                  onClick={() => {
                    if (isCandidateBlocked) {
                      showToast("Blocked candidates cannot apply for jobs", "error");
                    } else {
                      setShowApplyModal(true);
                    }
                  }}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    isCandidateBlocked 
                      ? "bg-gray-400 cursor-not-allowed" 
                      : "bg-green-600 hover:bg-green-700 text-white"
                  }`}
                  disabled={isCandidateBlocked}
                  title={isCandidateBlocked ? "Blocked candidates cannot apply" : ""}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Apply for Job
                </button>
              )}
              
              {(isAdmin || isPartner) && (
                <>
                  <button
                    onClick={() => {
                      setFormErrors({});
                      setShowEditForm(true);
                    }}
                    className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </button>
                  
                  {/* Block/Unblock Button - For both Admin and Partner */}
                  {candidate.status !== "BLOCKED" ? (
                    <button
                      onClick={handleBlockCandidate}
                      disabled={updatingCandidate}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                      Block Candidate
                    </button>
                  ) : (
                    <button
                      onClick={handleUnblockCandidate}
                      disabled={updatingCandidate}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Unblock Candidate
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Full Name</label>
              <p className="text-lg font-semibold text-gray-900">{candidate.fullName}</p>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Status</label>
              <div>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(candidate.status)}`}>
                  {candidate.status || "ACTIVE"}
                </span>
                {isCandidateBlocked && (
                  <span className="ml-2 text-xs text-red-600">(Blocked - Cannot apply for jobs)</span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Email</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <p className="text-gray-900">{candidate.email}</p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Phone</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <p className="text-gray-900">{candidate.phoneNormalized || "N/A"}</p>
              </div>
            </div>

            {candidate.dob && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Date of Birth</label>
                <p className="text-gray-900">{new Date(candidate.dob).toLocaleDateString()}</p>
              </div>
            )}

            {candidate.nationality && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Nationality</label>
                <p className="text-gray-900">{candidate.nationality}</p>
              </div>
            )}

            {candidate.passportNumber && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-500">Passport Number</label>
                <p className="text-gray-900">{candidate.passportNumber}</p>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Assigned Partner</label>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="text-gray-900 font-medium">
                  {candidate.createdByPartner?.name || "Not Assigned"}
                </p>
              </div>
            </div>
          </div>

          {candidateApplications && candidateApplications.length > 0 && (
            <div className="mt-8 pt-6 border-t border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Job Applications ({candidateApplications.length})
              </h3>
              <div className="divide-y divide-gray-100 border rounded-lg">
                {candidateApplications.map((app) => (
                  <div 
                    key={app.id} 
                    className="py-3 px-4 hover:bg-gray-50 cursor-pointer transition-colors flex justify-between items-center"
                    onClick={() => navigate(`/apply/${app.id}`)}
                  >
                    <div>
                      <p className="font-medium text-gray-800">{app.job?.title || "Job"}</p>
                      <p className="text-sm text-gray-500">
                        Applied: {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : "N/A"}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(app.status)}`}>
                      {app.status || "APPLIED"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Apply for Job Modal */}
      {(isAdmin || isPartner) && (
        <Modal 
          isOpen={showApplyModal} 
          onClose={() => {
            setShowApplyModal(false);
            setSelectedJobId("");
          }}
          title={`Apply for Job - ${candidate.fullName}`}
        >
          <div className="space-y-4">
            {isCandidateBlocked && (
              <div className="bg-red-50 p-3 rounded-lg border border-red-200">
                <p className="text-sm text-red-700 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  This candidate is blocked and cannot apply for jobs.
                </p>
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Job *
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
                disabled={isCandidateBlocked}
              >
                <option value="">-- Select a Job --</option>
                {availableJobsList.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} - {job.clientName || job.client?.name || ""} (Vacancies: {job.vacancyCount || job.vacancy})
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && candidate.createdByPartner && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-700">
                  This application will be submitted under partner: <strong>{candidate.createdByPartner.name}</strong>
                </p>
              </div>
            )}

            {isPartner && user?.partner && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-700">
                  Submitting application as partner: <strong>{user.partner.name}</strong>
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setShowApplyModal(false);
                setSelectedJobId("");
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg"
              disabled={applying}
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              disabled={applying || !selectedJobId || availableJobsList.length === 0 || isCandidateBlocked}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-green-400"
            >
              {applying ? "Submitting..." : "Submit Application"}
            </button>
          </div>
        </Modal>
      )}

      {/* Assign to Partner Modal - Only for Admin */}
      {isAdmin && (
        <Modal 
          isOpen={showAssignModal} 
          onClose={() => {
            setShowAssignModal(false);
            setSelectedPartnerId("");
          }}
          title={`Assign ${candidate.fullName} to Partner`}
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Partner *
              </label>
              <select
                value={selectedPartnerId}
                onChange={(e) => setSelectedPartnerId(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">-- Select a Partner --</option>
                {partners.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.name} ({partner.contactEmail})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setShowAssignModal(false);
                setSelectedPartnerId("");
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg"
              disabled={assigning}
            >
              Cancel
            </button>
            <button
              onClick={handleAssign}
              disabled={assigning || !selectedPartnerId}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-purple-400"
            >
              {assigning ? "Assigning..." : "Assign Candidate"}
            </button>
          </div>
        </Modal>
      )}

      {/* Edit Modal - Only for Admin and Partner */}
      {(isAdmin || isPartner) && (
        <Modal 
          isOpen={showEditForm} 
          onClose={() => {
            setShowEditForm(false);
            setFormErrors({});
          }}
          title="Edit Candidate"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input
                type="text"
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                className={`w-full border px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  formErrors.fullName ? "border-red-500" : "border-gray-300"
                }`}
              />
              {formErrors.fullName && (
                <p className="text-red-500 text-xs mt-1">{formErrors.fullName}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                disabled
                className={`w-full border px-3 py-2 rounded-lg bg-gray-100 cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  formErrors.email ? "border-red-500" : "border-gray-300"
                }`}
              />
              {formErrors.email && (
                <p className="text-red-500 text-xs mt-1">{formErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className={`w-full border px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  formErrors.phone ? "border-red-500" : "border-gray-300"
                }`}
              />
              {formErrors.phone && (
                <p className="text-red-500 text-xs mt-1">{formErrors.phone}</p>
              )}
              <p className="text-gray-400 text-xs mt-1">Exactly 10 digits required</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={form.dob}
                onChange={handleChange}
                className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nationality</label>
              <input
                type="text"
                name="nationality"
                value={form.nationality}
                onChange={handleChange}
                className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Passport Number</label>
              <input
                type="text"
                name="passportNumber"
                value={form.passportNumber}
                onChange={handleChange}
                className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setShowEditForm(false);
                setFormErrors({});
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg"
              disabled={updateLoading}
            >
              Cancel
            </button>

            <button
              onClick={handleUpdate}
              disabled={updateLoading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-green-400"
            >
              {updateLoading ? "Updating..." : "Update Candidate"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default CandidateDetails;