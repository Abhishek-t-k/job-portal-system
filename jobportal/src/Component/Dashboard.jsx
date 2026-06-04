import { useEffect, useState, useCallback } from "react";
import api from "../apis/api";
import { useAuth } from "../Context/AuthContext";
import { useNavigate } from "react-router-dom";
import Section from "../Component/Section";

function Dashboard() {
  const [partners, setPartners] = useState([]);
  const [clients, setClients] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  
  // Admin stats
  const [adminStats, setAdminStats] = useState({
    totalPartners: 0,
    totalClients: 0,
    totalJobs: 0,
    totalApplications: 0,
    activePartners: 0,
    activeClients: 0,
    pendingApplications: 0,
    approvedApplications: 0,
    totalCandidates: 0
  });
  
  // Partner-specific stats
  const [partnerStats, setPartnerStats] = useState({
    totalJobs: 0,
    totalApplications: 0,
    pendingApplications: 0,
    approvedApplications: 0,
    totalCandidates: 0
  });
  const [recentJobs, setRecentJobs] = useState([]);
  const [recentApplications, setRecentApplications] = useState([]);
  const [recentCandidates, setRecentCandidates] = useState([]);
  
  // Client-specific stats
  const [clientJobs, setClientJobs] = useState([]);
  const [clientApplications, setClientApplications] = useState([]);
  const [clientCandidates, setClientCandidates] = useState([]);
  const [clientStats, setClientStats] = useState({
    totalJobs: 0,
    totalApplications: 0,
    pendingApplications: 0,
    approvedApplications: 0,
    totalCandidates: 0
  });
  
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  // State to store client names for jobs
  const [jobClientNames, setJobClientNames] = useState({});

  // Function to fetch client name for a job
  const fetchClientNameForJob = async (jobId) => {
    try {
      const response = await api.get(`/jobs/${jobId}`);
      const clientName = response.data.client?.name || response.data.clientName || "N/A";
      setJobClientNames(prev => ({ ...prev, [jobId]: clientName }));
      return clientName;
    } catch (err) {
      console.error("Error fetching client for job:", jobId, err);
      setJobClientNames(prev => ({ ...prev, [jobId]: "N/A" }));
      return "N/A";
    }
  };

  // Fetch client names when recentJobs changes
  useEffect(() => {
    if (recentJobs && recentJobs.length > 0) {
      recentJobs.forEach(job => {
        if (job.id && !jobClientNames[job.id]) {
          fetchClientNameForJob(job.id);
        }
      });
    }
  }, [recentJobs]);
  
  const [clientNames, setClientNames] = useState({});

  useEffect(() => {
    const fetchClientNames = async () => {
      const names = {};
      for (const job of recentJobs) {
        if (job.clientId && !clientNames[job.clientId]) {
          try {
            const res = await api.get(`/clients/${job.clientId}`);
            names[job.clientId] = res.data.name;
          } catch (err) {
            names[job.clientId] = "Unknown";
          }
        }
      }
      setClientNames(prev => ({ ...prev, ...names }));
    };
    
    if (recentJobs.length > 0) {
      fetchClientNames();
    }
  }, [recentJobs]);

  // Helper function to parse response data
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

  // Fetch data function
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      console.log("Fetching dashboard data for role:", user?.role);
      
      if (isAdmin) {
        const [p, c, j, a, candidates] = await Promise.all([
          api.get("/partners"),
          api.get("/clients"),
          api.get("/jobs"),
          api.get("/apply"),
          api.get("/candidate"),
        ]);

        const partnersData = parseResponseData(p.data);
        const clientsData = parseResponseData(c.data);
        const jobsData = parseResponseData(j.data);
        const applicationsData = parseResponseData(a.data);
        const candidatesData = parseResponseData(candidates.data);

        setPartners(partnersData.slice(0, 4));
        setClients(clientsData.slice(0, 4));
        setJobs(jobsData.slice(0, 4));
        setApplications(applicationsData.slice(0, 4));
        
        const activePartners = partnersData.filter(p => p.status === "ACTIVE").length;
        const activeClients = clientsData.filter(c => c.status === "ACTIVE").length;
        const pendingApps = applicationsData.filter(app => app.status === "PENDING").length;
        const approvedApps = applicationsData.filter(app => app.status === "APPROVED").length;
        
        setAdminStats({
          totalPartners: partnersData.length,
          totalClients: clientsData.length,
          totalJobs: jobsData.length,
          totalApplications: applicationsData.length,
          activePartners: activePartners,
          activeClients: activeClients,
          pendingApplications: pendingApps,
          approvedApplications: approvedApps,
          totalCandidates: candidatesData.length
        });
        
      } else if (isPartner && user?.partner?.id) {
        const partnerId = user.partner.id;
        const partnerName = user.partner.name;
        
        console.log(`Loading dashboard for partner: ${partnerName} (${partnerId})`);
        
        const jobsRes = await api.get(`/partners/${partnerId}/jobs`);
        const jobsData = jobsRes.data?.AssignedJob || [];
        console.log(`Assigned jobs: ${jobsData.length}`);
        
        const assignedJobIds = new Set(jobsData.map(job => job.id));
        
        let candidatesData = [];
        let partnerCandidateIds = new Set();
        try {
          const candidatesRes = await api.get("/candidate");
          const allCandidates = parseResponseData(candidatesRes.data);
          
          candidatesData = allCandidates.filter(candidate => 
            candidate.createdByPartner?.id === partnerId
          );
          partnerCandidateIds = new Set(candidatesData.map(c => c.id));
          console.log(`Candidates created by partner: ${candidatesData.length}`);
        } catch (err) {
          console.log("Error fetching candidates:", err);
        }

        let applicationsData = [];
        try {
          const allAppsRes = await api.get("/apply");
          const allApplications = parseResponseData(allAppsRes.data);
          
          applicationsData = allApplications.filter(app => {
            const jobAssigned = assignedJobIds.has(app.job?.id);
            const candidateBelongsToPartner = partnerCandidateIds.has(app.candidate?.id);
            return jobAssigned && candidateBelongsToPartner;
          });
          
          console.log(`Applications for partner (both conditions): ${applicationsData.length}`);
        } catch (err) {
          console.log("Error fetching applications:", err);
        }

        const pendingApps = applicationsData.filter(app => 
          app.status === "PENDING" || app.status === "APPLIED"
        ).length;
        const approvedApps = applicationsData.filter(app => 
          app.status === "APPROVED"
        ).length;

        console.log(`Application stats - Total: ${applicationsData.length}, Pending: ${pendingApps}, Approved: ${approvedApps}`);

        setPartnerStats({
          totalJobs: jobsData.length,
          totalApplications: applicationsData.length,
          pendingApplications: pendingApps,
          approvedApplications: approvedApps,
          totalCandidates: candidatesData.length
        });

        setRecentJobs(jobsData.slice(0, 5));
        setRecentApplications(applicationsData.slice(0, 5));
        setRecentCandidates(candidatesData.slice(0, 5));
        
      } else if (isClient && user?.client?.id) {
        const clientId = user.client.id;
        const clientName = user.client.name;
        
        console.log(`Loading dashboard for client: ${clientName} (${clientId})`);
        
        const jobsRes = await api.get(`/clients/${clientId}/jobs`);
        let jobsData = parseResponseData(jobsRes.data);
        console.log(`Client jobs: ${jobsData.length}`);
        
        const clientJobIds = new Set(jobsData.map(job => job.id));
        
        let applicationsData = [];
        let applicationsWithJobInfo = [];
        try {
          const allAppsRes = await api.get("/apply");
          const allApplications = parseResponseData(allAppsRes.data);
          
          applicationsData = allApplications.filter(app => clientJobIds.has(app.job?.id));
          
          applicationsWithJobInfo = applicationsData.map(app => ({
            ...app,
            jobTitle: app.job?.title,
            clientName: app.job?.client?.name
          }));
          
          console.log(`Applications for client's jobs: ${applicationsData.length}`);
        } catch (err) {
          console.log("Error fetching applications:", err);
        }
        
        const uniqueCandidates = [];
        const candidateMap = new Map();
        applicationsData.forEach(app => {
          if (app.candidate && !candidateMap.has(app.candidate.id)) {
            candidateMap.set(app.candidate.id, {
              ...app.candidate,
              appliedJob: app.job?.title,
              applicationStatus: app.status,
              applicationDate: app.appliedAt
            });
            uniqueCandidates.push(candidateMap.get(app.candidate.id));
          }
        });
        
        console.log(`Unique candidates who applied: ${uniqueCandidates.length}`);
        
        const pendingApps = applicationsData.filter(app => app.status === "PENDING").length;
        const approvedApps = applicationsData.filter(app => app.status === "APPROVED").length;

        setClientStats({
          totalJobs: jobsData.length,
          totalApplications: applicationsData.length,
          pendingApplications: pendingApps,
          approvedApplications: approvedApps,
          totalCandidates: uniqueCandidates.length
        });

        const enhancedJobs = jobsData.map(job => ({
          ...job,
          applicationCount: applicationsData.filter(app => app.job?.id === job.id).length,
          pendingCount: applicationsData.filter(app => app.job?.id === job.id && app.status === "PENDING").length,
          approvedCount: applicationsData.filter(app => app.job?.id === job.id && app.status === "APPROVED").length
        }));

        setClientJobs(enhancedJobs.slice(0, 5));
        setClientApplications(applicationsWithJobInfo.slice(0, 5));
        setClientCandidates(uniqueCandidates.slice(0, 5));
      }
      
    } catch (err) {
      console.log("Error fetching dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isPartner, isClient, user]);

  // Listen for profile updates
  useEffect(() => {
    const handleProfileUpdate = () => {
      console.log("Profile update detected, refreshing...");
      setRefreshKey(prev => prev + 1);
    };
    
    const handleStorageChange = (e) => {
      if (e.key === 'profileUpdatedTimestamp' || e.key === 'jobCreatedTimestamp') {
        console.log("Storage change detected, refreshing...");
        setRefreshKey(prev => prev + 1);
      }
    };
    
    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Listen for job creation events
  useEffect(() => {
    fetchData();
    
    const handleJobCreated = () => {
      console.log("Job created event received, refreshing dashboard...");
      setRefreshKey(prev => prev + 1);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log("Tab became visible, refreshing dashboard...");
        setRefreshKey(prev => prev + 1);
      }
    };

    window.addEventListener('jobCreated', handleJobCreated);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      window.removeEventListener('jobCreated', handleJobCreated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Refresh when refreshKey changes
  useEffect(() => {
    if (refreshKey > 0) {
      fetchData();
    }
  }, [refreshKey, fetchData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // ==================== ADMIN DASHBOARD ====================
  if (isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="p-8">
          <div className="mb-8 fade-in-up">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-pink-600 flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>
                <p className="text-sm text-gray-500">Welcome back, {user?.fullName || "Admin"}!</p>
              </div>
            </div>
          </div>

          {/* Admin Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-5 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-blue-200" onClick={() => navigate("/partners")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Partners</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{adminStats.totalPartners}</p>
                  <p className="text-xs text-green-600 mt-1">Active: {adminStats.activePartners}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-green-200" onClick={() => navigate("/clients")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Clients</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{adminStats.totalClients}</p>
                  <p className="text-xs text-green-600 mt-1">Active: {adminStats.activeClients}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-purple-200" onClick={() => navigate("/jobs")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Jobs</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{adminStats.totalJobs}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-orange-200" onClick={() => navigate("/apply")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Applications</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{adminStats.totalApplications}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-indigo-200" onClick={() => navigate("/candidates")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Candidates</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{adminStats.totalCandidates}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Admin Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
            <Section title="Partners" data={partners} fields={["name", "contactEmail", "status"]} />
            <Section title="Clients" data={clients} fields={["name", "contactEmail", "status"]} />
            <Section title="Jobs" data={jobs} fields={["title", "description", "status"]} />
            <Section title="Applications" data={applications} fields={["candidate", "job", "status"]} />
          </div>
        </div>
      </div>
    );
  }

  // ==================== PARTNER DASHBOARD ====================
  if (isPartner) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="p-8">
          <div className="mb-8 fade-in-up">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Partner Dashboard</h1>
                <p className="text-sm text-gray-500">Welcome back, {user?.fullName || "Partner"}!</p>
                <p className="text-xs text-pink-600 mt-1">Partner: {user?.partner?.name}</p>
              </div>
            </div>
            <div className="flex gap-4 mt-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">📋 Jobs: {partnerStats.totalJobs}</span>
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">📝 Applications: {partnerStats.totalApplications}</span>
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">👥 Candidates: {partnerStats.totalCandidates}</span>
              {user?.partner?.canSwitchRole && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">🔄 Can Switch Role</span>
              )}
            </div>
          </div>

          {/* Partner Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-pink-200" onClick={() => navigate("/jobs")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Assigned Jobs</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{partnerStats.totalJobs}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-pink-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-green-200" onClick={() => navigate("/apply")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Applications Received</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{partnerStats.totalApplications}</p>
                  
                </div>
                <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-purple-200" onClick={() => navigate("/candidates")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">My Candidates</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{partnerStats.totalCandidates}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Jobs Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">Assigned Jobs ({recentJobs.length})</h3>
              <button onClick={() => navigate("/jobs")} className="text-pink-600 text-sm font-medium hover:text-pink-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {recentJobs.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <p>No jobs assigned yet.</p>
                  <p className="text-sm text-gray-400 mt-1">Contact admin to assign jobs to you.</p>
                </div>
              ) : (
                recentJobs.map((job) => (
                  <div key={job.id} className="p-4 hover:bg-pink-50 cursor-pointer transition-colors" onClick={() => navigate(`/jobs/${job.id}`)}>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium text-gray-800">{job.title}</p>
                        <p className="text-sm text-gray-500">Vacancies: {job.vacancy}</p>
                        <p className="text-xs text-gray-400">Client: {jobClientNames[job.id] || (job.client?.name) || job.clientName || "Loading..."}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        job.status === "OPEN" || job.status === "ACTIVE" 
                          ? "bg-green-100 text-green-700" 
                          : "bg-red-100 text-red-700"
                      }`}>
                        {job.status || "OPEN"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Applications Received Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.25s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">Applications Received ({recentApplications.length})</h3>
              <button onClick={() => navigate("/apply")} className="text-pink-600 text-sm font-medium hover:text-pink-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {recentApplications.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p>No applications received yet.</p>
                  <p className="text-sm text-gray-400 mt-1">Applications for your assigned jobs will appear here.</p>
                </div>
              ) : (
                recentApplications.map((app) => (
                  <div key={app.id} className="p-4 hover:bg-pink-50 cursor-pointer transition-colors" onClick={() => navigate(`/apply/${app.id}`)}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium text-gray-800">{app.candidate?.name || "Candidate"}</p>
                        <p className="text-sm text-gray-500 mt-1">For: {app.job?.title || "Job"}</p>
                        <p className="text-xs text-gray-400">Applied: {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : "N/A"}</p>
                      </div>
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                        app.status === "PENDING" || app.status === "APPLIED" ? "bg-yellow-100 text-yellow-700" :
                        app.status === "APPROVED" ? "bg-green-100 text-green-700" : 
                        app.status === "REJECTED" ? "bg-red-100 text-red-700" :
                        "bg-blue-100 text-blue-700"
                      }`}>
                        {app.status || "APPLIED"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* My Candidates Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 fade-in-up" style={{ animationDelay: "0.3s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">My Candidates ({recentCandidates.length})</h3>
              <button onClick={() => navigate("/candidates")} className="text-pink-600 text-sm font-medium hover:text-pink-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {recentCandidates.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <p>No candidates found.</p>
                  <p className="text-sm text-gray-400 mt-1">Click "Add Candidate" in the Candidates page to create your first candidate.</p>
                </div>
              ) : (
                recentCandidates.map((candidate) => (
                  <div key={candidate.id} className="p-4 hover:bg-pink-50 cursor-pointer transition-colors" onClick={() => navigate(`/candidates/${candidate.id}`)}>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium text-gray-800">{candidate.fullName || candidate.name}</p>
                        <p className="text-sm text-gray-500">{candidate.email}</p>
                        <p className="text-xs text-gray-400">Phone: {candidate.phoneNormalized || "N/A"}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        candidate.status === "ACTIVE" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                      }`}>
                        {candidate.status || "ACTIVE"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== CLIENT DASHBOARD ====================
  if (isClient) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="p-8">
          <div className="mb-8 fade-in-up">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-800">Client Dashboard</h1>
                  <p className="text-sm text-gray-500">Welcome back, {user?.fullName || "Client"}!</p>
                  <p className="text-xs text-teal-600 mt-1">Client: {user?.client?.name}</p>
                </div>
              </div>
              <button onClick={() => navigate("/jobs")} className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Post Job
              </button>
            </div>
            <div className="flex gap-4 mt-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">📋 Jobs: {clientStats.totalJobs}</span>
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">📝 Applications: {clientStats.totalApplications}</span>
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">👥 Candidates: {clientStats.totalCandidates}</span>
            </div>
          </div>

          {/* Client Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8 fade-in-up" style={{ animationDelay: "0.1s" }}>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-teal-200" onClick={() => navigate("/jobs")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Jobs</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{clientStats.totalJobs}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-green-200" onClick={() => navigate("/apply")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Applications Received</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{clientStats.totalApplications}</p>
                  
                </div>
                <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition-all hover:border-purple-200" onClick={() => navigate("/candidates")}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Candidates Who Applied</p>
                  <p className="text-3xl font-bold text-gray-800 mt-1">{clientStats.totalCandidates}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Jobs */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.2s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">Recent Jobs ({clientJobs.length})</h3>
              <button onClick={() => navigate("/jobs")} className="text-teal-600 text-sm font-medium hover:text-teal-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {clientJobs.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <p>No jobs posted yet.</p>
                  <p className="text-sm text-gray-400 mt-1">Click "Post Job" to create your first job.</p>
                </div>
              ) : (
                clientJobs.map((job) => (
                  <div key={job.id} className="p-4 hover:bg-teal-50 cursor-pointer transition-colors" onClick={() => navigate(`/jobs/${job.id}`)}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium text-gray-800">{job.title}</p>
                        <p className="text-sm text-gray-500 mt-1">Vacancies: {job.vacancyCount || job.vacancy}</p>
                        <div className="flex gap-3 mt-2">
                          <span className="text-xs text-blue-600">📋 Applications: {job.applicationCount || 0}</span>
                        </div>
                      </div>
                      <span className={`ml-4 px-2 py-1 rounded-full text-xs font-semibold ${
                        job.status === "OPEN" || job.status === "ACTIVE" 
                          ? "bg-green-100 text-green-700" 
                          : "bg-red-100 text-red-700"
                      }`}>
                        {job.status || "OPEN"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Applications */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6 fade-in-up" style={{ animationDelay: "0.25s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">Recent Applications ({clientApplications.length})</h3>
              <button onClick={() => navigate("/apply")} className="text-teal-600 text-sm font-medium hover:text-teal-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {clientApplications.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p>No applications received yet.</p>
                  <p className="text-sm text-gray-400 mt-1">Applications for your jobs will appear here.</p>
                </div>
              ) : (
                clientApplications.map((app) => (
                  <div key={app.id} className="p-4 hover:bg-teal-50 cursor-pointer transition-colors" onClick={() => navigate(`/apply/${app.id}`)}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium text-gray-800">{app.candidate?.fullName || app.candidate?.name || "Candidate"}</p>
                        <p className="text-sm text-gray-500 mt-1">Applied for: {app.job?.title || "Job"}</p>
                        <div className="flex gap-2 mt-1 text-xs text-gray-400">
                          {app.candidate?.email && <span>📧 {app.candidate.email}</span>}
                          {app.candidate?.phoneNormalized && <span>📞 {app.candidate.phoneNormalized}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                          app.status === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                          app.status === "APPROVED" ? "bg-green-100 text-green-700" : 
                          app.status === "REJECTED" ? "bg-red-100 text-red-700" :
                          "bg-blue-100 text-blue-700"
                        }`}>
                          {app.status || "APPLIED"}
                        </span>
                        <p className="text-xs text-gray-400 mt-1">{app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : "N/A"}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Candidates */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 fade-in-up" style={{ animationDelay: "0.3s" }}>
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-semibold text-gray-800">Candidates Who Applied ({clientCandidates.length})</h3>
              <button onClick={() => navigate("/candidates")} className="text-teal-600 text-sm font-medium hover:text-teal-700 transition-colors">View All →</button>
            </div>
            <div className="divide-y divide-gray-100">
              {clientCandidates.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <p>No candidates have applied yet.</p>
                  <p className="text-sm text-gray-400 mt-1">Candidates who apply to your jobs will appear here.</p>
                </div>
              ) : (
                clientCandidates.map((candidate) => (
                  <div key={candidate.id} className="p-4 hover:bg-teal-50 cursor-pointer transition-colors" onClick={() => navigate(`/candidates/${candidate.id}`)}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium text-gray-800">{candidate.fullName || candidate.name}</p>
                        <p className="text-sm text-gray-500 mt-1">{candidate.email}</p>
                        <div className="flex gap-2 mt-1 text-xs text-gray-400">
                          {candidate.phoneNormalized && <span>📞 {candidate.phoneNormalized}</span>}
                          {candidate.nationality && <span>🌍 {candidate.nationality}</span>}
                        </div>
                        {candidate.appliedJob && <p className="text-xs text-teal-600 mt-1">Applied for: {candidate.appliedJob}</p>}
                      </div>
                      <div className="text-right">
                        {candidate.applicationStatus && (
                          <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                            candidate.applicationStatus === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                            candidate.applicationStatus === "APPROVED" ? "bg-green-100 text-green-700" : 
                            candidate.applicationStatus === "REJECTED" ? "bg-red-100 text-red-700" :
                            "bg-blue-100 text-blue-700"
                          }`}>
                            {candidate.applicationStatus}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Fallback
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-8">
      <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-xl">
        Unknown user role. Please contact support.
      </div>
    </div>
  );
}

export default Dashboard;