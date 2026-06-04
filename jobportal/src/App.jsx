import { BrowserRouter, Route, Routes } from "react-router-dom"
import Login from "./Component/Login"
import Dashboard from "./Component/Dashboard"
import './index.css'
import MainLayout from "./layout/MainLayout"
import ProtectedRoute from "./Component/ProtectedRoute"
import Clients from "./Component/Clients"
import ClientDetails from "./Component/ClientDetails"
import Partners from "./Component/Partners"
import PartnerDetails from "./Component/PartnerDetails"
import JobDetails from "./Component/JobDetails"
import Jobs from "./Component/Jobs"
import CandidateDetails from "./Component/CandidateDetails"
import Candidates from "./Component/Candidates"
import ApplicationDetails from "./Component/ApplicationDetails"
import Applications from "./Component/Applications"
import './App.css'
function App(){
  // Add this to App.jsx for debugging CSRF issues
if (process.env.NODE_ENV === 'development') {
  window.debugCsrf = () => {
    const token = document.cookie
      .split("; ")
      .find(row => row.startsWith("XSRF-TOKEN"))
      ?.split("=")[1];
    console.log("Current CSRF Token:", token);
    console.log("All Cookies:", document.cookie);
    return token;
  };
}
  return (
   <BrowserRouter>
      <Routes>

        {/* Login */}
        <Route path="/login" element={<Login />} />

        {/* Layout */}
        <Route path="/" element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="clients" element={<Clients />} />
          <Route path="clients/:id" element={<ClientDetails />} />
          <Route path="partners" element={<Partners />} />
          <Route path="partners/:id" element={<PartnerDetails />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="candidates" element={<Candidates />} />
          <Route path="/candidates/:id" element={<CandidateDetails />} />
          <Route path="apply" element={<Applications />} />
          <Route path="/apply/:id" element={<ApplicationDetails />} /> 

        </Route>

      </Routes>
    </BrowserRouter>
  )
}
export default App