import { useEffect, useState } from "react";
import api from "../apis/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import Modal from "../Component/Modal";

function Applications() {
  const [applications, setApplications] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [partners, setPartners] = useState([]);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [form, setForm] = useState({
    candidateId: "",
    jobId: "",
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
  const [jobFilter, setJobFilter] = useState("ALL");

  const [deleteApplicationModal, setDeleteApplicationModal] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [updatingApplicationId, setUpdatingApplicationId] = useState(null);

  useEffect(() => {
    fetchApplications();
    fetchCandidates();
    fetchJobs();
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

  const fetchApplications = async () => {
    try {
      let applicationsData = [];
      
      if (isAdmin) {
        const res = await api.get("/apply");
        applicationsData = parseResponseData(res.data);
        console.log("Admin: All applications", applicationsData.length);
        
      } else if (isPartner && user?.partner?.id) {
        const partnerId = user.partner.id;
        
        console.log(`🔍 Fetching applications for partner: ${user.partner.name} (ID: ${partnerId})`);
        
        const jobsRes = await api.get(`/partners/${partnerId}/jobs`);
        const assignedJobs = jobsRes.data?.AssignedJob || [];
        const assignedJobIds = new Set(assignedJobs.map(job => job.id));
        
        console.log(`📋 Assigned jobs to this partner: ${assignedJobs.length}`);
        
        const candidatesRes = await api.get("/candidate");
        const allCandidates = parseResponseData(candidatesRes.data);
        const partnerCandidates = allCandidates.filter(
          candidate => candidate.createdByPartner?.id === partnerId
        );
        const partnerCandidateIds = new Set(partnerCandidates.map(c => c.id));
        
        console.log(`👥 Candidates belonging to this partner: ${partnerCandidates.length}`);
        
        const allAppsRes = await api.get("/apply");
        const allApplications = parseResponseData(allAppsRes.data);
        
        applicationsData = allApplications.filter(app => {
          const isJobAssignedToPartner = assignedJobIds.has(app.job?.id);
          const isCandidateBelongsToPartner = partnerCandidateIds.has(app.candidate?.id);
          return isJobAssignedToPartner && isCandidateBelongsToPartner;
        });
        
        console.log(`✅ FINAL: Partner sees ${applicationsData.length} applications`);
        
      } else if (isClient && user?.client?.id) {
        const clientId = user.client.id;
        const jobsRes = await api.get(`/clients/${clientId}/jobs`);
        const clientJobs = parseResponseData(jobsRes.data);
        const clientJobIds = new Set(clientJobs.map(job => job.id));
        
        const allAppsRes = await api.get("/apply");
        const allApplications = parseResponseData(allAppsRes.data);
        
        applicationsData = allApplications.filter(app => clientJobIds.has(app.job?.id));
        console.log(`Client sees ${applicationsData.length} applications`);
      }
      
      setApplications(applicationsData);
      
    } catch (err) {
      console.log("Error fetching applications:", err);
      showToast("Failed to fetch applications", "error");
      setApplications([]);
    }
  };

const fetchCandidates = async () => {
  try {
    let url = "/candidate";
    if (isPartner && user?.partner?.id) {
      url = `/candidate?partnerId=${user.partner.id}`;
    }
    const res = await api.get(url);
    let candidatesData = parseResponseData(res.data);
    
    if (isPartner && user?.partner?.id) {
      candidatesData = candidatesData.filter(
        candidate => candidate.createdByPartner?.id === user.partner.id
      );
      console.log(`Partner sees ${candidatesData.length} candidates`);
    }
    
    // 🔥 FILTER: Exclude blocked candidates
    candidatesData = candidatesData.filter(candidate => candidate.status !== "BLOCKED");
    console.log(`After removing blocked candidates: ${candidatesData.length} candidates`);
    
    setCandidates(candidatesData);
    console.log(`Loaded ${candidatesData.length} candidates`);
  } catch (err) {
    console.log("Error fetching candidates:", err);
    showToast("Failed to fetch candidates", "error");
    setCandidates([]);
  }
};

  const fetchJobs = async () => {
  try {
    let jobsData = [];
    
    if (isAdmin) {
      const res = await api.get("/jobs");
      jobsData = parseResponseData(res.data);
      // 🔥 FILTER: Only show OPEN jobs
      jobsData = jobsData.filter(job => job.status === "OPEN" || job.status === "ACTIVE");
      console.log("Admin loaded open jobs:", jobsData.length);
    } 
    else if (isPartner && user?.partner?.id) {
      const res = await api.get(`/partners/${user.partner.id}/jobs`);
      let assignedJobs = res.data?.AssignedJob || [];
      
      // 🔥 Fetch full job details for each job to get the status
      const jobsWithDetails = await Promise.all(
        assignedJobs.map(async (job) => {
          try {
            const jobDetails = await api.get(`/jobs/${job.id}`);
            return jobDetails.data;
          } catch (err) {
            console.log(`Error fetching details for job ${job.id}:`, err);
            return { ...job, status: "UNKNOWN" };
          }
        })
      );
      
      jobsData = jobsWithDetails;
      
      // Log to debug what status values are coming
      console.log("Partner jobs with details:", jobsData.map(job => ({ 
        title: job.title, 
        status: job.status 
      })));
      
      // 🔥 FILTER: Only show OPEN jobs
      jobsData = jobsData.filter(job => job.status === "OPEN" || job.status === "ACTIVE");
      
      console.log(`Partner loaded ${jobsData.length} open assigned jobs`);
    }
    else if (isClient && user?.client?.id) {
      const res = await api.get(`/clients/${user.client.id}/jobs`);
      jobsData = parseResponseData(res.data);
      // 🔥 FILTER: Only show OPEN jobs (exclude CLOSED)
      jobsData = jobsData.filter(job => job.status === "OPEN" || job.status === "ACTIVE");
      console.log(`Client loaded ${jobsData.length} open jobs`);
    }
    
    setJobs(jobsData);
  } catch (err) {
    console.log("Error fetching jobs:", err);
    showToast("Failed to fetch jobs", "error");
    setJobs([]);
  }
};

  const fetchPartners = async () => {
  try {
    const res = await api.get("/partners");
    let partnersData = parseResponseData(res.data);
    
    // 🔥 FILTER: Exclude blocked partners from dropdown
    partnersData = partnersData.filter(partner => partner.status !== "BLOCKED");
    setPartners(partnersData);
    console.log(`Loaded ${partnersData.length} active partners (excluding blocked)`);
  } catch (err) {
    console.log("Error fetching partners:", err);
    setPartners([]);
  }
};

  const parseResponseData = (data) => {
    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.content)) {
      return data.content;
    } else if (data && Array.isArray(data.data)) {
      return data.data;
    } else if (data && typeof data === 'object') {
      for (const key in data) {
        if (Array.isArray(data[key])) {
          return data[key];
        }
      }
    }
    return [];
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };


  const resetForm = () => {
    setForm({
      candidateId: "",
      jobId: "",
      partnerId: ""
    });
  };

  const handleSubmit = async () => {
    if (!form.candidateId) {
      showToast("Please select a candidate", "error");
      return;
    }
    if (!form.jobId) {
      showToast("Please select a job", "error");
      return;
    }

    setLoading(true);
    try {
      const requestData = {
        candidateId: form.candidateId,
        jobId: form.jobId
      };

      if (isAdmin && form.partnerId) {
        requestData.partnerId = form.partnerId;
      }

      const res = await api.post("/apply", requestData);

      showToast(res.data.message || "Application submitted successfully ✅", "success");
      
      setShowApplyModal(false);
      resetForm();
      fetchApplications();

    } catch (err) {
      console.log("ERROR:", err.response?.data);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || "Error applying candidate ❌";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteApplication = async () => {
  try {
    setUpdatingApplicationId(selectedApplication.id);

    const res = await api.delete(
      `/apply/${selectedApplication.id}`
    );

    setApplications(prev =>
      prev.filter(
        app => app.id !== selectedApplication.id
      )
    );

    setDeleteApplicationModal(false);
    setSelectedApplication(null);

    showToast(
      res.data.message || "Application deleted successfully ✅",
      "success"
    );

  } catch (err) {

    showToast(
      err.response?.data?.message ||
      "Failed to delete application ❌",
      "error"
    );

  } finally {
    setUpdatingApplicationId(null);
  }
};

  const getStatusColor = (status) => {
    const colors = {
      APPLIED: "bg-orange-100 text-orange-800",
      SHORTLISTED: "bg-yellow-100 text-yellow-800",
      HIRED: "bg-green-100 text-green-800",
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

  // Filter applications based on search term, status, and job
  const filteredApplications = applications.filter(app => {
    const candidateName = app.candidate?.fullName || app.candidate?.name || "";
    const candidateEmail = app.candidate?.email || "";
    const jobTitle = app.job?.title || "";
    const clientName = app.job?.client?.name || "";
    const partnerName = app.partner?.name || "";
    
    const matchesSearch = candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          candidateEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          jobTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          partnerName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "ALL" || app.status === statusFilter;
    const matchesJob = jobFilter === "ALL" || app.job?.id === jobFilter;
    
    return matchesSearch && matchesStatus && matchesJob;
  });

  // Get unique job titles for filter dropdown
  const uniqueJobs = Array.from(new Map(applications.map(app => [app.job?.id, app.job])).values()).filter(job => job);

  // Add debug info for partner
  if (isPartner && applications.length === 0 && jobs.length > 0) {
    console.log("Debug: Partner has jobs but no applications yet");
  }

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

        {/* Header - ORANGE THEME */}
        <div className="flex flex-col-2 lg:flex-row justify-between items-start lg:items-center gap-4 mb-8 fade-in-up">
          <div className="relative">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Applications</h1>
                <p className="text-sm text-gray-500">
                  {isClient && user?.client 
                    ? `Applications for ${user.client.name}'s jobs`
                    : isPartner && user?.partner
                    ? `Applications for jobs assigned to ${user.partner.name}`
                    : "Manage candidate job applications"}
                </p>
              </div>
            </div>
          </div>

          {(isAdmin || isPartner) && (
            <button
              onClick={() => { resetForm(); setShowApplyModal(true); }}
              className="group bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white px-5 py-2.5 rounded-xl transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              <svg className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-semibold">Apply Candidate</span>
            </button>
          )}
        </div>

        {/* Stats Cards - ORANGE THEME */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Total Applications</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{applications.length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Applied</p>
                <p className="text-3xl font-bold text-orange-600 mt-1">{applications.filter(a => a.status === "APPLIED").length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Shortlisted</p>
                <p className="text-3xl font-bold text-yellow-600 mt-1">{applications.filter(a => a.status === "SHORTLISTED").length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-yellow-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">Hired</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{applications.filter(a => a.status === "HIRED").length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar - ORANGE THEME */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
          <div className="p-5">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1">
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400 group-focus-within:text-orange-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search by candidate name, email, job title, client or partner..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all bg-gray-50 hover:bg-white"
                  />
                </div>
              </div>
              <div className="lg:w-48">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Status</option>
                    <option value="APPLIED">📝 Applied</option>
                    <option value="SHORTLISTED">⭐ Shortlisted</option>
                    <option value="HIRED">✅ Hired</option>
                    <option value="REJECTED">❌ Rejected</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="lg:w-64">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <select
                    value={jobFilter}
                    onChange={(e) => setJobFilter(e.target.value)}
                    className="w-full pl-10 pr-8 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 appearance-none bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Jobs</option>
                    {uniqueJobs.map(job => (
                      <option key={job.id} value={job.id}>
                        {job.title}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
              {(searchTerm || statusFilter !== "ALL" || jobFilter !== "ALL") && (
                <button
                  onClick={() => { setSearchTerm(""); setStatusFilter("ALL"); setJobFilter("ALL"); }}
                  className="px-5 py-2.5 text-gray-600 hover:text-white hover:bg-red-500 border border-gray-200 hover:border-red-500 rounded-xl transition-all flex items-center gap-2 group"
                >
                  <svg className="w-4 h-4 group-hover:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  <span className="text-sm font-medium">Clear</span>
                </button>
              )}
            </div>
            {filteredApplications.length !== applications.length && (
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
                  <p className="text-sm text-gray-600">
                    Showing <span className="font-semibold text-orange-600">{filteredApplications.length}</span> of{" "}
                    <span className="font-semibold text-gray-700">{applications.length}</span> applications
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Applications Grid */}
        {filteredApplications.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center fade-in-up">
            <svg className="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-xl text-gray-500 mb-2">No applications found</p>
            <p className="text-sm text-gray-400">
              {searchTerm || statusFilter !== "ALL" || jobFilter !== "ALL"
                ? "Try adjusting your search or filter criteria"
                : isPartner 
                  ? "No applications received for jobs assigned to you yet"
                  : isClient
                    ? "No candidates have applied to your jobs yet"
                    : 'Click "Apply Candidate" to submit an application'}
            </p>
            {isPartner && jobs.length === 0 && !(searchTerm || statusFilter !== "ALL" || jobFilter !== "ALL") && (
              <p className="text-sm text-orange-600 mt-2">⚠️ You don't have any jobs assigned. Contact an admin to assign jobs to you.</p>
            )}
            {isPartner && jobs.length > 0 && applications.length === 0 && !(searchTerm || statusFilter !== "ALL" || jobFilter !== "ALL") && (
              <p className="text-sm text-orange-600 mt-2">You have {jobs.length} job(s) assigned. Applications will appear here when candidates apply.</p>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 fade-in-up" style={{ animationDelay: "0.3s" }}>
            {filteredApplications.map((app) => (
              <div
                key={app.id}
                className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-orange-200 flex flex-col"
              >
                <div className="relative h-1">
                  <div className={`absolute inset-0 ${
                    app.status === "APPLIED" ? "bg-gradient-to-r from-orange-400 to-orange-500" :
                    app.status === "SHORTLISTED" ? "bg-gradient-to-r from-yellow-400 to-yellow-500" :
                    app.status === "HIRED" ? "bg-gradient-to-r from-green-400 to-green-500" :
                    app.status === "REJECTED" ? "bg-gradient-to-r from-red-400 to-red-500" :
                    "bg-gradient-to-r from-gray-400 to-gray-500"
                  }`}></div>
                </div>
                
                <div className="p-5 flex-1 cursor-pointer" onClick={() => navigate(`/apply/${app.id}`)}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg text-gray-800 group-hover:text-orange-600 transition-colors">
                        {app.candidate?.fullName || app.candidate?.name || "Candidate"}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">{app.job?.title || "Job"}</p>
                      {app.job?.client && (
                        <p className="text-xs text-gray-400 mt-1">Client: {app.job.client.name}</p>
                      )}
                    </div>
                    <div className={`px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${
                      app.status === "APPLIED" ? "bg-orange-500 text-white" :
                      app.status === "SHORTLISTED" ? "bg-yellow-500 text-white" :
                      app.status === "HIRED" ? "bg-green-500 text-white" :
                      app.status === "REJECTED" ? "bg-red-500 text-white" :
                      "bg-gray-500 text-white"
                    }`}>
                      {app.status || "APPLIED"}
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-orange-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Email</p>
                        <p className="text-sm text-gray-800 font-medium truncate">{app.candidate?.email || "N/A"}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-50 group-hover:bg-orange-50 transition-all">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Phone</p>
                        <p className="text-sm text-gray-800 font-medium">{app.candidate?.phoneNormalized || "N/A"}</p>
                      </div>
                    </div>
                  </div>

                  {app.appliedAt && (
                    <div className="mt-3 pt-2">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        Applied: {new Date(app.appliedAt).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                  
                  {app.partner && (
                    <div className="mt-1">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Partner: {app.partner.name}
                      </p>
                    </div>
                  )}
                </div>
                
                {/* Delete button at bottom left */}
                {(isAdmin || isPartner) && (
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedApplication(app);
                        setDeleteApplicationModal(true);
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 text-red-600 hover:text-white hover:bg-red-500 rounded-lg transition-all duration-200 text-sm font-medium group/delete"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Apply Candidate Modal - ORANGE THEME */}
        {(isAdmin || isPartner) && (
          <Modal isOpen={showApplyModal} onClose={() => { setShowApplyModal(false); resetForm(); }} title="Apply Candidate to Job">
            <div className="space-y-5">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Partner <span className="text-red-500">*</span></label>
                  <select
                    name="partnerId"
                    value={form.partnerId}
                    onChange={handleChange}
                    className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                  >
                    <option value="">-- Select Partner --</option>
                    {partners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name} ({partner.contactEmail})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1.5">Select which partner is submitting this application</p>
                </div>
              )}

              {isPartner && user?.partner && (
                <div className="bg-orange-50 p-3 rounded-xl">
                  <p className="text-sm text-orange-700">Submitting application as: <strong>{user.partner.name}</strong></p>
                  <p className="text-xs text-orange-600 mt-1">You can only apply for candidates that belong to your organization.</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Candidate <span className="text-red-500">*</span></label>
                <select
                  name="candidateId"
                  value={form.candidateId}
                  onChange={handleChange}
                  className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                >
                  <option value="">-- Select Candidate --</option>
                  {candidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.fullName || candidate.name} ({candidate.email})
                    </option>
                  ))}
                </select>
                {candidates.length === 0 && (
                  <p className="text-xs text-orange-600 mt-1.5">No candidates available. {isPartner && "Only candidates belonging to your organization are shown."}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Job <span className="text-red-500">*</span></label>
                <select
                  name="jobId"
                  value={form.jobId}
                  onChange={handleChange}
                  className="w-full border border-gray-300 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                >
                  <option value="">-- Select Job --</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} - {job.clientName || ""} (Vacancies: {job.vacancyCount || job.vacancy})
                    </option>
                  ))}
                </select>
                {jobs.length === 0 && (
                  <p className="text-xs text-orange-600 mt-1.5">
                    {isPartner ? "No jobs assigned to you yet. Contact admin to assign jobs." : "No jobs available. Please create a job first."}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-gray-100">
              <button onClick={() => { setShowApplyModal(false); resetForm(); }} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-medium" disabled={loading}>Cancel</button>
              <button onClick={handleSubmit} disabled={loading || candidates.length === 0 || jobs.length === 0} className="px-5 py-2.5 bg-gradient-to-r from-orange-600 to-amber-600 text-white rounded-xl hover:from-orange-700 hover:to-amber-700 transition-all font-medium shadow-md disabled:opacity-50">
                {loading ? <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg> Submitting...</span> : "Submit Application"}
              </button>
            </div>
          </Modal>
        )}
      </div>
      {deleteApplicationModal && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

    <div className="bg-white rounded-xl p-6 w-[400px] shadow-xl">

      <h2 className="text-lg font-bold mb-2">
        Delete Application
      </h2>

      <p className="text-gray-600 mb-6">
        Are you sure you want to delete this application?
      </p>

      <div className="flex justify-end gap-2">

        <button
          onClick={() => {
            setDeleteApplicationModal(false);
            setSelectedApplication(null);
          }}
          className="px-4 py-2 bg-gray-300 rounded"
        >
          Cancel
        </button>

        <button
          onClick={confirmDeleteApplication}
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

export default Applications;