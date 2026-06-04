import { useEffect, useState } from "react";
import api from "../apis/api";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [partners, setPartners] = useState([]);
  const [assignedPartners, setAssignedPartners] = useState([]);
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);
  const [closingJob, setClosingJob] = useState(false);
  const [updatingJob, setUpdatingJob] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    vacancyCount: "",
    status: ""
  });
  const { user } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  useEffect(() => {
    if (id) {
      fetchJobWithClient();
      fetchApplications();
      if (isAdmin) {
        fetchPartners();
        fetchAssignedPartners();
      }
    } else {
      setError("Invalid job ID");
      setLoading(false);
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

  const fetchJob = async () => {
    try {
      const res = await api.get(`/jobs/${id}`);
      
      if (res.data) {
        setJob(res.data);
        setEditForm({
          title: res.data.title || "",
          description: res.data.description || "",
          vacancyCount: res.data.vacancyCount || "",
          status: res.data.status || "OPEN"
        });
        setError(null);
      } else {
        setError("Job not found");
      }
    } catch (err) {
      console.error("Error fetching job:", err);
      
      if (err.response?.status === 401) {
        setError("Session expired. Redirecting to login...");
        setTimeout(() => {
          window.location.href = '/login';
        }, 2000);
      } else if (err.response?.status === 404) {
        setError("Job not found");
      } else if (err.response?.status === 403) {
        setError("You don't have permission to view this job");
      } else {
        setError(err.response?.data?.error || "Failed to load job details");
      }
    } finally {
      setLoading(false);
    }
  };

  // For partner users, fetch client info separately
useEffect(() => {
  const fetchClientForPartnerJob = async () => {
    if (isPartner && job && !job.client && id) {
      console.log("Partner view: Fetching client for job", id);
      try {
        // Try to get job details which might include client
        const jobDetailsRes = await api.get(`/jobs/${id}`);
        if (jobDetailsRes.data && jobDetailsRes.data.client) {
          setJob(prev => ({ ...prev, client: jobDetailsRes.data.client }));
          console.log("Client fetched:", jobDetailsRes.data.client);
        } else if (jobDetailsRes.data && jobDetailsRes.data.clientId) {
          // If we have clientId, fetch client separately
          const clientRes = await api.get(`/clients/${jobDetailsRes.data.clientId}`);
          setJob(prev => ({ ...prev, client: clientRes.data }));
          console.log("Client fetched by ID:", clientRes.data);
        }
      } catch (err) {
        console.error("Error fetching client for partner:", err);
      }
    }
  };
  
  fetchClientForPartnerJob();
}, [isPartner, job, id]);
  // Add this function after your fetchJob function
const fetchJobWithClient = async () => {
  try {
    const res = await api.get(`/jobs/${id}`);
    console.log("Job API response:", res.data);
    
    if (res.data) {
      let jobData = res.data;
      
      // If we already have client data from previous state, preserve it if new data doesn't have it
      if (job && job.client && !jobData.client) {
        jobData.client = job.client;
      }
      
      // Also try to fetch client if missing
      if (!jobData.client && jobData.clientId) {
        try {
          const clientRes = await api.get(`/clients/${jobData.clientId}`);
          jobData.client = clientRes.data;
        } catch (err) {
          console.log("Could not fetch client:", err);
        }
      }
      
      setJob(jobData);
      setEditForm({
        title: jobData.title || "",
        description: jobData.description || "",
        vacancyCount: jobData.vacancyCount || "",
        status: jobData.status || "OPEN"
      });
      setError(null);
    } else {
      setError("Job not found");
    }
  } catch (err) {
    console.error("Error fetching job:", err);
    
    if (err.response?.status === 401) {
      setError("Session expired. Redirecting to login...");
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    } else if (err.response?.status === 404) {
      setError("Job not found");
    } else if (err.response?.status === 403) {
      setError("You don't have permission to view this job");
    } else {
      setError(err.response?.data?.error || "Failed to load job details");
    }
  } finally {
    setLoading(false);
  }
};

  const fetchApplications = async () => {
    setApplicationsLoading(true);
    try {
      const res = await api.get(`/apply?jobId=${id}`);
      
      let applicationsData = [];
      if (Array.isArray(res.data)) {
        applicationsData = res.data;
      } else if (res.data?.content && Array.isArray(res.data.content)) {
        applicationsData = res.data.content;
      } else if (res.data?.data && Array.isArray(res.data.data)) {
        applicationsData = res.data.data;
      } else {
        applicationsData = [];
      }
      
      setApplications(applicationsData);
    } catch (err) {
      console.error("Error fetching applications:", err);
      setApplications([]);
    } finally {
      setApplicationsLoading(false);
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

  const fetchAssignedPartners = async () => {
    try {
      const res = await api.get(`/jobs/${id}/assigned-partners`);
      setAssignedPartners(res.data || []);
    } catch (err) {
      console.log("Error fetching assigned partners:", err);
      setAssignedPartners([]);
    }
  };

  const handleAssignPartner = async () => {
    if (!selectedPartnerId) {
      showToast("Please select a partner", "error");
      return;
    }

    setAssignLoading(true);
    try {
      const res = await api.post(`/jobs/${id}/assign-partner`, {
        partnerId: selectedPartnerId
      });

      showToast(res.data.message || "Partner assigned successfully ✅", "success");
      setShowAssignModal(false);
      setSelectedPartnerId("");
      fetchAssignedPartners();
      fetchJob();

    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error assigning partner ❌";
      showToast(errorMsg, "error");
    } finally {
      setAssignLoading(false);
    }
  };

 const handleCloseJob = async () => {
 

  setClosingJob(true);
  try {
    const res = await api.post(`/jobs/${id}/close`);
    showToast(res.data.message || "Job closed successfully ✅", "success");
    
    // Update local state directly instead of refetching
    setJob(prevJob => ({ 
      ...prevJob, 
      status: "CLOSED",
      // Preserve client data
      client: prevJob.client
    }));
    
  } catch (err) {
    console.error("ERROR closing job:", err);
    const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error closing job ❌";
    showToast(errorMsg, "error");
  } finally {
    setClosingJob(false);
  }
};

const handleReopenJob = async () => {
  

  setClosingJob(true);
  try {
    const res = await api.post(`/jobs/${id}/reopen`);
    showToast(res.data.message || "Job reopened successfully ✅", "success");
    
    // Update local state directly instead of refetching
    setJob(prevJob => ({ 
      ...prevJob, 
      status: "OPEN",
      // Preserve client data
      client: prevJob.client
    }));
    
  } catch (err) {
    console.log("ERROR:", err.response?.data);
    const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error reopening job ❌";
    showToast(errorMsg, "error");
  } finally {
    setClosingJob(false);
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
      editForm.title !== (job?.title || "") ||
      editForm.description !== (job?.description || "") ||
      editForm.vacancyCount !== (job?.vacancyCount?.toString() || "") ||
      editForm.status !== (job?.status || "OPEN")
    );
  };

  // Update Job
  const handleUpdateJob = async () => {
    // Check if any changes were made
    if (!hasEditFormChanged()) {
      showToast("No changes to update", "info");
      setShowEditModal(false);
      return;
    }

    if (!editForm.title.trim()) {
      showToast("Job title is required", "error");
      return;
    }
    if (!editForm.description.trim()) {
      showToast("Job description is required", "error");
      return;
    }
    if (!editForm.vacancyCount || parseInt(editForm.vacancyCount) < 1) {
      showToast("Vacancy count must be at least 1", "error");
      return;
    }

    setUpdatingJob(true);
    try {
      const requestData = {
        title: editForm.title,
        description: editForm.description,
        vacancyCount: parseInt(editForm.vacancyCount),
        status: editForm.status
      };

      const res = await api.put(`/jobs/${id}`, requestData);
      
      showToast(res.data.message || "Job updated successfully ✅", "success");
      setShowEditModal(false);
      fetchJob();

    } catch (err) {
      console.error("Error updating job:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error updating job ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdatingJob(false);
    }
  };

  const getUnassignedPartners = () => {
    const assignedPartnerIds = assignedPartners.map(p => p.id);
    return partners.filter(partner => !assignedPartnerIds.includes(partner.id));
  };

  const getStatusColor = (status) => {
    const colors = {
      OPEN: "bg-green-100 text-green-800",
      CLOSED: "bg-red-100 text-red-800",
      DRAFT: "bg-gray-100 text-gray-800",
      IN_PROGRESS: "bg-yellow-100 text-yellow-800",
      PENDING: "bg-yellow-100 text-yellow-800",
      APPROVED: "bg-green-100 text-green-800",
      REJECTED: "bg-red-100 text-red-800",
      ACTIVE: "bg-green-100 text-green-800",
      SUBMITTED: "bg-blue-100 text-blue-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getApplicationStats = () => {
    const total = applications.length;
    const pending = applications.filter(app => app.status === "PENDING").length;
    const approved = applications.filter(app => app.status === "APPROVED").length;
    const rejected = applications.filter(app => app.status === "REJECTED").length;
    const submitted = applications.filter(app => app.status === "SUBMITTED").length;
    return { total, pending, approved, rejected, submitted };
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
            <p className="text-gray-600">Loading job details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <ToastNotification />
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Go Back
        </button>
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{error}</span>
          </div>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-6">
        <ToastNotification />
        <button
          onClick={() => navigate("/jobs")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Jobs
        </button>
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded-lg">
          Job data is unavailable. Please try again later.
        </div>
      </div>
    );
  }

  const appStats = getApplicationStats();
  const canCloseJob = (isAdmin || isClient) && job.status !== "CLOSED";
  const canReopenJob = (isAdmin || isClient) && job.status === "CLOSED";
  const canEditJob = (isAdmin || isClient) && job.status !== "CLOSED";

  // ==================== PARTNER VIEW ====================
if (isPartner) {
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

      <button
        onClick={() => navigate("/jobs")}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to Assigned Jobs
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">{job.title || "Untitled Job"}</h2>
            <p className="text-gray-600 mt-1">Assigned Job Details</p>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Status</label>
              <div>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(job.status)}`}>
                  {job.status || "OPEN"}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Vacancies</label>
              <p className="text-lg font-semibold text-gray-900">{job.vacancyCount || 0}</p>
            </div>

            <div className="space-y-1 ">
              <label className="text-sm font-medium text-gray-500">Description</label>
              <p className="text-gray-700 whitespace-pre-wrap">{job.description || "No description provided"}</p>
            </div>

            {/* Client Info - Always try to display */}
            <div className="space-y-1 ">
              <label className="text-sm font-medium text-gray-500">Client</label>
              <p className="text-gray-900">
                {job.client?.name || job.clientName || "No client assigned"}
              </p>
            </div>

           
          </div>
        </div>
      </div>
    </div>
  );
}

  // ==================== ADMIN & CLIENT VIEW ====================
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

      <button
        onClick={() => navigate("/jobs")}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to Jobs
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
          <div className="flex justify-between items-center flex-wrap gap-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{job.title || "Untitled Job"}</h2>
              <p className="text-gray-600 mt-1">Job Details</p>
              <p className="text-xs text-gray-400 mt-1">ID: {id}</p>
            </div>
            <div className="flex gap-2">
              {canEditJob && (
                <button
                  onClick={() => {
                    setEditForm({
                      title: job.title || "",
                      description: job.description || "",
                      vacancyCount: job.vacancyCount?.toString() || "",
                      status: job.status || "OPEN"
                    });
                    setShowEditModal(true);
                  }}
                  className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Job
                </button>
              )}
              {canCloseJob && (
                <button
                  onClick={handleCloseJob}
                  disabled={closingJob}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  {closingJob ? "Closing..." : "Close Job"}
                </button>
              )}
              
              {canReopenJob && (
                <button
                  onClick={handleReopenJob}
                  disabled={closingJob}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  {closingJob ? "Reopening..." : "Reopen Job"}
                </button>
              )}
              
              {isAdmin && (
                <button
                  onClick={() => setShowAssignModal(true)}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Assign Partner
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Status</label>
              <div>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(job.status)}`}>
                  {job.status || "OPEN"}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-500">Vacancies</label>
              <p className="text-lg font-semibold text-gray-900">{job.vacancyCount || 0}</p>
            </div>

            <div className="space-y-1 ">
              <label className="text-sm font-medium text-gray-500">Description</label>
              <p className="text-gray-700 whitespace-pre-wrap">{job.description || "No description provided"}</p>
            </div>

            {job.client && (
              <div className="space-y-1 ">
                <label className="text-sm font-medium text-gray-500">Client</label>
                <p className="text-gray-900">{job.client.name}</p>
              </div>
            )}

            
          </div>

          {/* Assigned Partners Section */}
          {assignedPartners.length > 0 && (
            <div className="mt-8 pt-6 border-t border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Assigned Partners
                <span className="ml-2 text-sm text-gray-500">({assignedPartners.length})</span>
              </h3>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {assignedPartners.map((partner) => (
                  <div 
                    key={partner.id} 
                    className="bg-gray-50 p-3 rounded-lg border border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors"
                    onClick={() => navigate(`/partners/${partner.id}`)}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold">
                        {partner.name?.charAt(0) || "P"}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-gray-800">{partner.name}</p>
                        <p className="text-sm text-gray-500">{partner.contactEmail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Job Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditForm({
            title: job?.title || "",
            description: job?.description || "",
            vacancyCount: job?.vacancyCount?.toString() || "",
            status: job?.status || "OPEN"
          });
        }}
        title="Edit Job"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Job Title *
            </label>
            <input
              type="text"
              name="title"
              value={editForm.title}
              onChange={handleEditChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Job Description *
            </label>
            <textarea
              name="description"
              value={editForm.description}
              onChange={handleEditChange}
              rows="4"
              className="w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Number of Vacancies *
            </label>
            <input
              type="number"
              name="vacancyCount"
              min="1"
              value={editForm.vacancyCount}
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
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => {
              setShowEditModal(false);
              setEditForm({
                title: job?.title || "",
                description: job?.description || "",
                vacancyCount: job?.vacancyCount?.toString() || "",
                status: job?.status || "OPEN"
              });
            }}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            disabled={updatingJob}
          >
            Cancel
          </button>

          <button
            onClick={handleUpdateJob}
            disabled={updatingJob}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-green-400 disabled:cursor-not-allowed font-medium"
          >
            {updatingJob ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Updating...
              </span>
            ) : (
              "Update Job"
            )}
          </button>
        </div>
      </Modal>

      {/* Assign Partner Modal */}
      <Modal
        isOpen={showAssignModal}
        onClose={() => {
          setShowAssignModal(false);
          setSelectedPartnerId("");
        }}
        title="Assign Partner to Job"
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
              {getUnassignedPartners().map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name} ({partner.contactEmail})
                </option>
              ))}
            </select>
            {getUnassignedPartners().length === 0 && (
              <p className="text-sm text-yellow-600 mt-2">
                All partners are already assigned to this job.
              </p>
            )}
          </div>

          {assignedPartners.length > 0 && (
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-2">Currently Assigned:</p>
              <div className="space-y-1">
                {assignedPartners.map((partner) => (
                  <p key={partner.id} className="text-sm text-gray-600">
                    • {partner.name}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => {
              setShowAssignModal(false);
              setSelectedPartnerId("");
            }}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
          >
            Cancel
          </button>

          <button
            onClick={handleAssignPartner}
            disabled={assignLoading || !selectedPartnerId || getUnassignedPartners().length === 0}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-green-400 disabled:cursor-not-allowed font-medium"
          >
            {assignLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Assigning...
              </span>
            ) : (
              "Assign Partner"
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default JobDetails;