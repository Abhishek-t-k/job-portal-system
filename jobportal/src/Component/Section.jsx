// src/Component/Section.jsx
import { useNavigate } from "react-router-dom";

function Section({ title, data, fields }) {
  const navigate = useNavigate();

  const handleViewAll = () => {
    const routes = {
      Partners: "/partners",
      Clients: "/clients",
      Jobs: "/jobs",
      Applications: "/apply"
    };
    navigate(routes[title] || "/");
  };

  const getFieldLabel = (field) => {
    const labels = {
      name: "Name",
      status: "Status",
      title: "Title",
      description: "Description",
      contactEmail: "Email",
      contactPhone: "Phone",
      candidate: "Candidate",
      job: "Job",
      appliedAt: "Applied Date"
    };
    return labels[field] || field;
  };

  const getStatusColor = (status) => {
    const colors = {
      ACTIVE: "bg-green-100 text-green-800",
      INACTIVE: "bg-red-100 text-red-800",
      PENDING: "bg-yellow-100 text-yellow-800",
      APPROVED: "bg-blue-100 text-blue-800",
      REJECTED: "bg-gray-100 text-gray-800",
      SUBMITTED: "bg-purple-100 text-purple-800",
      REVIEWING: "bg-indigo-100 text-indigo-800"
    };
    return colors[status?.toUpperCase()] || "bg-gray-100 text-gray-800";
  };

  // 🔥 Get value from nested objects
  const getFieldValue = (item, field) => {
    // Handle candidate object
    if (field === 'candidate') {
      if (item.candidate) {
        return item.candidate.fullName || item.candidate.name || "N/A";
      }
      return "N/A";
    }
    
    // Handle job object
    if (field === 'job') {
      if (item.job) {
        return item.job.title || item.job.name || "N/A";
      }
      return "N/A";
    }
    
    // Handle applied date
    if (field === 'appliedAt') {
      return item.appliedAt ? new Date(item.appliedAt).toLocaleDateString() : "N/A";
    }
    
    // Handle regular fields
    return item[field] || "N/A";
  };

  const formatValue = (value, field) => {
    if (!value || value === "N/A") return "N/A";
    
    if (field === "status") {
      return (
        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(value)}`}>
          {value}
        </span>
      );
    }
    
    return value;
  };

  const handleItemClick = (item) => {
    const routes = {
      Partners: `/partners/${item.id}`,
      Clients: `/clients/${item.id}`,
      Jobs: `/jobs/${item.id}`,
      Applications: `/apply/${item.id}`
    };
    navigate(routes[title]);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-300">
      {/* Header */}
      <div className="flex justify-between items-center p-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex items-center gap-2">
          <div className="w-1 h-6 bg-blue-600 rounded-full"></div>
          <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
         
        </div>
        <button 
          onClick={handleViewAll}
          className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1 transition-colors"
        >
          View All
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Content */}
      {data.length === 0 ? (
        <div className="p-8 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
          </div>
          <p className="text-gray-500">No {title.toLowerCase()} found</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {data.map((item) => (
            <div 
              key={item.id}
              className="p-4 hover:bg-gray-50 transition-all duration-200 cursor-pointer group"
              onClick={() => handleItemClick(item)}
            >
              <div className="space-y-2">
                {fields.map((field) => {
                  const value = getFieldValue(item, field);
                  return (
                    <div key={field} className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">
                        {getFieldLabel(field)}:
                      </span>
                      <div className="text-sm font-medium text-gray-800 text-right">
                        {formatValue(value, field)}
                      </div>
                    </div>
                  );
                })}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-2">
                  <span className="text-xs text-blue-600 flex items-center justify-end gap-1">
                    Click to view details
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Section;