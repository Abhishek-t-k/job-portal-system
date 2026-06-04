import { useEffect, useState } from "react";
import api from "../apis/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [assignedJobs, setAssignedJobs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [updatingJobId, setUpdatingJobId] = useState(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    vacancyCount: 1,
    clientId: ""
  });
  const [formErrors, setFormErrors] = useState({});
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isClient = user?.role === "CLIENT_USER";
  const isPartner = user?.role === "PARTNER_USER";

  // Filter states for Admin/Client view
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Filter states for Partner view
  const [partnerSearchTerm, setPartnerSearchTerm] = useState("");
  const [partnerStatusFilter, setPartnerStatusFilter] = useState("ALL");

  const [deleteJobModal, setDeleteJobModal] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  useEffect(() => {
    fetchJobs();
    if (isAdmin) {
      fetchClients();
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

  const getClientDisplayName = (job) => {
    if (isClient && user?.client) {
      return null;
    }
    return "Client: " + (job.clientName || job.client?.name || "No Client Assigned");
  };

  const fetchJobs = async () => {
  try {
    if (isPartner && user?.partner?.id) {
      setLoadingJobs(true);
      const res = await api.get(`/partners/${user.partner.id}/jobs`);
      let jobsData = res.data?.AssignedJob || [];
      
      const jobsWithClientInfo = await Promise.all(
        jobsData.map(async (job) => {
          try {
            const jobDetails = await api.get(`/jobs/${job.id}`);
            const clientName = jobDetails.data.client?.name || 
                              jobDetails.data.clientName || 
                              "No Client Assigned";
            return { 
              ...job, 
              clientName: clientName,
              status: job.status || jobDetails.data.status || "OPEN"
            };
          } catch (err) {
            return { 
              ...job, 
              clientName: "No Client Assigned",
              status: job.status || "OPEN"
            };
          }
        })
      );
      
      setAssignedJobs(jobsWithClientInfo);
      setLoadingJobs(false);
    } else {
      const res = await api.get("/jobs");
      let jobsData = res.data || [];
      
      const jobsWithClientName = jobsData.map(job => ({
        ...job,
        clientName: job.client?.name || job.clientName || "No Client Assigned"
      }));
      
      setJobs(jobsWithClientName);
    }
  } catch (err) {
    console.log("Error fetching jobs:", err);
    showToast("Failed to fetch jobs", "error");
    setLoadingJobs(false);
  }
};

  const fetchClients = async () => {
    try {
      const res = await api.get("/clients");
      setClients(res.data);
    } catch (err) {
      console.log("Error fetching clients:", err);
    }
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.name === "vacancyCount" ? parseInt(e.target.value) : e.target.value
    });
    if (formErrors[e.target.name]) {
      setFormErrors({
        ...formErrors,
        [e.target.name]: ""
      });
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!form.title.trim()) {
      errors.title = "Job title is required";
    } else if (form.title.length < 3) {
      errors.title = "Job title must be at least 3 characters";
    }
    
    if (!form.description.trim()) {
      errors.description = "Job description is required";
    } else if (form.description.length < 10) {
      errors.description = "Job description must be at least 10 characters";
    }
    
    if (!form.vacancyCount || form.vacancyCount < 1) {
      errors.vacancyCount = "Vacancy count must be at least 1";
    } else if (form.vacancyCount > 100) {
      errors.vacancyCount = "Vacancy count cannot exceed 100";
    }
    
    if (isAdmin && !form.clientId) {
      errors.clientId = "Please select a client";
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      showToast("Please fix the errors in the form", "error");
      return;
    }

    setLoading(true);
    try {
      const requestData = {
        title: form.title,
        description: form.description,
        vacancyCount: form.vacancyCount
      };

      if (isAdmin && form.clientId) {
        requestData.clientId = form.clientId;
      }

      const res = await api.post("/jobs", requestData);
      
      let clientName = "No Client Assigned";
      if (isClient && user?.client) {
        clientName = user.client.name;
      } else if (isAdmin && form.clientId) {
        const selectedClient = clients.find(c => c.id === form.clientId);
        clientName = selectedClient?.name || "No Client Assigned";
      }
      
      let newJobId = res.data.id || res.data.jobId || res.data.job?.id;
      
      if (newJobId) {
        const newJob = {
          id: newJobId,
          title: form.title,
          description: form.description,
          vacancyCount: form.vacancyCount,
          status: "OPEN",
          clientName: clientName
        };
        setJobs(prevJobs => [newJob, ...prevJobs]);
      } else {
        await fetchJobs();
      }

      showToast(res.data.message || "Job created successfully ✅", "success");
      
      setShowForm(false);
      setForm({ title: "", description: "", vacancyCount: 1, clientId: "" });
      setFormErrors({});
      
      window.dispatchEvent(new Event('jobCreated'));
      localStorage.setItem('refreshDashboard', Date.now().toString());
      
    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error creating job ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteJob = async () => {
  try {

    setUpdatingJobId(selectedJob.id);

    await api.delete(`/jobs/${selectedJob.id}`);

    setJobs(prev =>
      prev.filter(
        j => j.id !== selectedJob.id
      )
    );

    setDeleteJobModal(false);
    setSelectedJob(null);

  } catch (err) {

    console.error(err);

  } finally {

    setUpdatingJobId(null);

  }
};

  const handleCloseJob = async (jobId, jobTitle) => {
    if (!jobId) {
      showToast("Invalid job ID", "error");
      return;
    }

    setUpdatingJobId(jobId);
    try {
      const res = await api.post(`/jobs/${jobId}/close`);
      
      setJobs(prevJobs => 
        prevJobs.map(job => 
          job.id === jobId ? { ...job, status: "CLOSED" } : job
        )
      );
      
      setAssignedJobs(prevJobs => 
        prevJobs.map(job => 
          job.id === jobId ? { ...job, status: "CLOSED" } : job
        )
      );
      
      showToast(res.data.message || "Job closed successfully ✅", "success");
    } catch (err) {
      console.log("ERROR closing job:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error closing job ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdatingJobId(null);
    }
  };

  const handleReopenJob = async (jobId, jobTitle) => {
    if (!jobId) {
      showToast("Invalid job ID", "error");
      return;
    }

    setUpdatingJobId(jobId);
    try {
      const res = await api.post(`/jobs/${jobId}/reopen`);
      
      setJobs(prevJobs => 
        prevJobs.map(job => 
          job.id === jobId ? { ...job, status: "OPEN" } : job
        )
      );
      
      setAssignedJobs(prevJobs => 
        prevJobs.map(job => 
          job.id === jobId ? { ...job, status: "OPEN" } : job
        )
      );
      
      showToast(res.data.message || "Job reopened successfully ✅", "success");
    } catch (err) {
      console.log("ERROR reopening job:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error reopening job ❌";
      showToast(errorMsg, "error");
    } finally {
      setUpdatingJobId(null);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      OPEN: "bg-green-100 text-green-800",
      CLOSED: "bg-red-100 text-red-800",
      DRAFT: "bg-gray-100 text-gray-800",
      IN_PROGRESS: "bg-yellow-100 text-yellow-800",
      ACTIVE: "bg-green-100 text-green-800"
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

  // Filter jobs for Admin/Client view
  const filteredJobs = jobs.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          job.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (job.clientName && job.clientName.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === "ALL" || job.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Filter assigned jobs for Partner view
  const filteredAssignedJobs = assignedJobs.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(partnerSearchTerm.toLowerCase()) ||
                          job.description.toLowerCase().includes(partnerSearchTerm.toLowerCase()) ||
                          (job.clientName && job.clientName.toLowerCase().includes(partnerSearchTerm.toLowerCase()));
    const matchesStatus = partnerStatusFilter === "ALL" || job.status === partnerStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // ==================== PARTNER VIEW  ====================
  if (isPartner) {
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

          <div className="mb-8 fade-in-up">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Assigned Jobs</h1>
                <p className="text-sm text-gray-500">Jobs assigned to {user?.partner?.name || "you"}</p>
              </div>
            </div>
          </div>

          {/* Partner Filter Bar - PINK THEME */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.1s" }}>
  <div className="p-5">
    <div className="flex flex-col lg:flex-row gap-4">
      <div className="flex-1">
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400 group-focus-within:text-cyan-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search by title, description or client..."
            value={partnerSearchTerm}
            onChange={(e) => setPartnerSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all bg-gray-50 hover:bg-white"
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
            value={partnerStatusFilter}
            onChange={(e) => setPartnerStatusFilter(e.target.value)}
            className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
          >
            <option value="ALL">All Status</option>
            <option value="OPEN">🟢 Open</option>
            <option value="CLOSED">🔴 Closed</option>
          </select>
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>
      {(partnerSearchTerm || partnerStatusFilter !== "ALL") && (
        <button
          onClick={() => { setPartnerSearchTerm(""); setPartnerStatusFilter("ALL"); }}
          className="px-5 py-2.5 text-gray-600 hover:text-white hover:bg-red-500 border border-gray-200 hover:border-red-500 rounded-xl transition-all flex items-center gap-2 group"
        >
          <svg className="w-4 h-4 group-hover:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
          <span className="text-sm font-medium">Clear</span>
        </button>
      )}
    </div>
    {filteredAssignedJobs.length !== assignedJobs.length && (
      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-cyan-500 rounded-full animate-pulse"></div>
          <p className="text-sm text-gray-600">
            Showing <span className="font-semibold text-cyan-600">{filteredAssignedJobs.length}</span> of{" "}
            <span className="font-semibold text-gray-700">{assignedJobs.length}</span> jobs
          </p>
        </div>
      </div>
    )}
  </div>
</div>

          {loadingJobs ? (
            <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-600 mx-auto mb-4"></div>
              <p className="text-gray-500">Loading jobs...</p>
            </div>
          ) : filteredAssignedJobs.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center fade-in-up">
              <svg className="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <p className="text-xl text-gray-500 mb-2">No jobs found</p>
              <p className="text-sm text-gray-400">
                {partnerSearchTerm || partnerStatusFilter !== "ALL" 
                  ? "Try adjusting your search or filter criteria" 
                  : "Jobs assigned to you by admin will appear here"}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 fade-in-up" style={{ animationDelay: "0.2s" }}>
              {filteredAssignedJobs.map((job) => (
                <div
                  key={job.id}
                  className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-pink-200"
                >
                  <div className="relative h-1">
                    <div className={`absolute inset-0 ${
                      job.status === "OPEN" ? "bg-gradient-to-r from-green-400 to-green-500" : 
                      job.status === "CLOSED" ? "bg-gradient-to-r from-red-400 to-red-500" :
                      "bg-gradient-to-r from-gray-400 to-gray-500"
                    }`}></div>
                  </div>
                  
                  <div className="p-5 cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-gray-800 group-hover:text-cyan-600 transition-colors line-clamp-1">
                          {job.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <div className={`w-2 h-2 rounded-full ${
                            job.status === "OPEN" ? "bg-green-400 animate-pulse" :
                            job.status === "CLOSED" ? "bg-red-400" : "bg-gray-400"
                          }`}></div>
                          <p className={`text-xs font-medium ${
                            job.status === "OPEN" ? "text-green-600" :
                            job.status === "CLOSED" ? "text-red-600" : "text-gray-500"
                          }`}>
                            {job.status === "OPEN" ? "Open" : job.status === "CLOSED" ? "Closed" : "Unknown"}
                          </p>
                        </div>
                      </div>
                      <div className={`px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${
                        job.status === "OPEN" ? "bg-green-500 text-white" :
                        job.status === "CLOSED" ? "bg-red-500 text-white" : "bg-gray-500 text-white"
                      }`}>
                        {job.status || "OPEN"}
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-cyan-50 transition-all">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Vacancies</p>
                          <p className="text-sm text-gray-800 font-medium">{job.vacancy}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-blue-50 transition-al">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Description</p>
                          <p className="text-sm text-gray-600 line-clamp-2">{job.description}</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                        Client: {job.clientName || "No Client Assigned"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== ADMIN/CLIENT VIEW (TEAL/CYAN THEME FOR JOBS) ====================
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

        {/* Header Section - BLUE THEME for Admin/Client */}
        <div className="flex flex-col-2 lg:flex-row justify-between items-start lg:items-center gap-4 mb-8 fade-in-up">
  <div className="relative">
    <div className="flex items-center gap-3 mb-2">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Jobs</h1>
        <p className="text-sm text-gray-500">Manage and monitor all job postings</p>
      </div>
    </div>
  </div>

  {(isAdmin || isClient) && (
    <button
      onClick={() => {
        setForm({ title: "", description: "", vacancyCount: 1, clientId: "" });
        setFormErrors({});
        setShowForm(true);
      }}
      className="group bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white px-5 py-2.5 rounded-xl transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
    >
      <svg className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
      </svg>
      <span className="font-semibold">Post Job</span>
    </button>
  )}
</div>

        {/* Stats Cards - BLUE THEME */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Total Jobs</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{jobs.length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Open</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{jobs.filter(j => j.status === "OPEN").length}</p>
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
                <p className="text-sm text-gray-500 font-medium">Closed</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{jobs.filter(j => j.status === "CLOSED").length}</p>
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
                <p className="text-sm text-gray-500 font-medium">Total Vacancies</p>
                <p className="text-3xl font-bold text-teal-600 mt-1">{jobs.reduce((sum, job) => sum + (job.vacancyCount || 0), 0)}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar - TEAL/CYAN THEME for Jobs */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
          <div className="p-5">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1">
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400 group-focus-within:text-teal-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search by title, description or client..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50 hover:bg-white"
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
                    className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Status</option>
                    <option value="OPEN">🟢 Open</option>
                    <option value="CLOSED">🔴 Closed</option>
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
            {filteredJobs.length !== jobs.length && (
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-teal-500 rounded-full animate-pulse"></div>
                  <p className="text-sm text-gray-600">
                    Showing <span className="font-semibold text-teal-600">{filteredJobs.length}</span> of{" "}
                    <span className="font-semibold text-gray-700">{jobs.length}</span> jobs
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Jobs Grid - TEAL/CYAN THEME for Job Cards */}
        {filteredJobs.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center fade-in-up">
            <svg className="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <p className="text-xl text-gray-500 mb-2">No jobs found</p>
            <p className="text-sm text-gray-400">
              {searchTerm || statusFilter !== "ALL" 
                ? "Try adjusting your search or filter criteria" 
                : 'Click "Post Job" to create your first job'}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 fade-in-up" style={{ animationDelay: "0.3s" }}>
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-teal-200"
              >
                <div className="relative h-1">
                  <div className={`absolute inset-0 ${
                    job.status === "OPEN" ? "bg-gradient-to-r from-green-400 to-green-500" : 
                    job.status === "CLOSED" ? "bg-gradient-to-r from-red-400 to-red-500" :
                    "bg-gradient-to-r from-teal-400 to-teal-500"
                  }`}></div>
                </div>
                
                <div className="p-5 cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg text-gray-800 group-hover:text-teal-600 transition-colors line-clamp-1">
                        {job.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <div className={`w-2 h-2 rounded-full ${
                          job.status === "OPEN" ? "bg-green-400 animate-pulse" :
                          job.status === "CLOSED" ? "bg-red-400" : "bg-teal-400"
                        }`}></div>
                        <p className={`text-xs font-medium ${
                          job.status === "OPEN" ? "text-green-600" :
                          job.status === "CLOSED" ? "text-red-600" : "text-teal-600"
                        }`}>
                          {job.status === "OPEN" ? "Open" : job.status === "CLOSED" ? "Closed" : "Unknown"}
                        </p>
                      </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${
                      job.status === "OPEN" ? "bg-green-500 text-white" :
                      job.status === "CLOSED" ? "bg-red-500 text-white" : "bg-teal-500 text-white"
                    }`}>
                      {job.status || "OPEN"}
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-teal-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Vacancies</p>
                        <p className="text-sm text-gray-800 font-medium">{job.vacancyCount}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-blue-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Description</p>
                        <p className="text-sm text-gray-600 line-clamp-2">{job.description}</p>
                      </div>
                    </div>
                  </div>

                  {!isClient && (
                    <div className="mt-3 pt-2">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                        {getClientDisplayName(job)}
                      </p>
                    </div>
                  )}
                </div>
                
                {(isAdmin || isClient) && (
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">

  <button
    onClick={(e) => {
      e.stopPropagation();
      setSelectedJob(job);
      setDeleteJobModal(true);
    }}
    disabled={updatingJobId === job.id}
    className="flex items-center gap-2 px-3 py-1.5 text-red-600 hover:text-white hover:bg-red-500 rounded-lg transition-all duration-200 text-sm font-medium group/delete"
  >
    {updatingJobId === job.id ? (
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

        {/* Post Job Modal - BLUE THEME */}
        <Modal isOpen={showForm} onClose={() => { setShowForm(false); setForm({ title: "", description: "", vacancyCount: 1, clientId: "" }); setFormErrors({}); }} title="Post New Job">
          <div className="space-y-5">
            {isAdmin && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Client <span className="text-red-500">*</span></label>
                <select
                  name="clientId"
                  value={form.clientId}
                  onChange={handleChange}
                  className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${formErrors.clientId ? "border-red-500" : "border-gray-300"}`}
                >
                  <option value="">-- Select Client --</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name} ({client.contactEmail})
                    </option>
                  ))}
                </select>
                {formErrors.clientId && <p className="text-red-500 text-xs mt-1.5">{formErrors.clientId}</p>}
              </div>
            )}

            {isClient && user?.client && (
              <div className="bg-blue-50 p-3 rounded-xl">
                <p className="text-sm text-blue-700">Posting job for: <strong>{user.client.name}</strong></p>
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Job Title <span className="text-red-500">*</span></label>
              <input type="text" name="title" placeholder="Enter job title" value={form.title} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all ${formErrors.title ? "border-red-500" : "border-gray-300"}`} autoFocus />
              {formErrors.title && <p className="text-red-500 text-xs mt-1.5">{formErrors.title}</p>}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Job Description <span className="text-red-500">*</span></label>
              <textarea name="description" placeholder="Enter job description (minimum 10 characters)" value={form.description} onChange={handleChange} rows="4" className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all ${formErrors.description ? "border-red-500" : "border-gray-300"}`} />
              {formErrors.description && <p className="text-red-500 text-xs mt-1.5">{formErrors.description}</p>}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Number of Vacancies <span className="text-red-500">*</span></label>
              <input type="number" name="vacancyCount" min="1" max="100" value={form.vacancyCount} onChange={handleChange} className={`w-full border px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all ${formErrors.vacancyCount ? "border-red-500" : "border-gray-300"}`} />
              {formErrors.vacancyCount && <p className="text-red-500 text-xs mt-1.5">{formErrors.vacancyCount}</p>}
              <p className="text-gray-400 text-xs mt-1.5">Minimum 1, Maximum 100</p>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-gray-100">
            <button onClick={() => { setShowForm(false); setForm({ title: "", description: "", vacancyCount: 1, clientId: "" }); setFormErrors({}); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium" disabled={loading}>Cancel</button>
            <button onClick={handleSubmit} disabled={loading} className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-xl hover:from-teal-700 hover:to-cyan-700 transition-all font-medium shadow-md disabled:opacity-50">
              {loading ? <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg> Creating...</span> : "Post Job"}
            </button>
          </div>
        </Modal>
      </div>
      {deleteJobModal && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

    <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl">

      <h2 className="text-lg font-bold mb-2">
        Delete Job
      </h2>

      <p className="text-gray-600 mb-6">
        Are you sure you want to delete
        <strong>
          {" "}
          {selectedJob?.title}
        </strong>
        ?
      </p>

      <div className="flex justify-end gap-2">

        <button
          onClick={() => {
            setDeleteJobModal(false);
            setSelectedJob(null);
          }}
          className="px-4 py-2 bg-gray-300 rounded"
        >
          Cancel
        </button>

        <button
          onClick={confirmDeleteJob}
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

export default Jobs;