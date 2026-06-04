import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";

function Sidebar({ open, setOpen }) {
  const location = useLocation();
  const { user } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isPartner = user?.role === "PARTNER_USER";
  const isClient = user?.role === "CLIENT_USER";

  // Define all menu items with their visibility rules
  const allMenuItems = [
    { name: "Dashboard", path: "/dashboard", icon: "📊", roles: ["ADMIN", "SUPER_ADMIN", "PARTNER_USER", "CLIENT_USER"] },
    { name: "Clients", path: "/clients", icon: "👥", roles: ["ADMIN", "SUPER_ADMIN"] },
    { name: "Partners", path: "/partners", icon: "🤝", roles: ["ADMIN", "SUPER_ADMIN"] },
    { name: "Jobs", path: "/jobs", icon: "💼", roles: ["ADMIN", "SUPER_ADMIN", "PARTNER_USER", "CLIENT_USER"] },
    { name: "Candidates", path: "/candidates", icon: "👤", roles: ["ADMIN", "SUPER_ADMIN", "PARTNER_USER", "CLIENT_USER"] }, // ✅ Client can see
    { name: "Applications", path: "/apply", icon: "📝", roles: ["ADMIN", "SUPER_ADMIN", "PARTNER_USER", "CLIENT_USER"] },
  ];

  // Filter menu based on user role
  const menu = allMenuItems.filter(item => {
    if (isAdmin) return true;
    if (isPartner) return item.roles.includes("PARTNER_USER");
    if (isClient) return item.roles.includes("CLIENT_USER");
    return false;
  });

  // Get role-based title
  const getSidebarTitle = () => {
    if (isAdmin) return "Admin Panel";
    if (isPartner) return "Partner Panel";
    if (isClient) return "Client Panel";
    return "Dashboard";
  };

  const getRoleVersion = () => {
    if (isAdmin) return "Full System Access";
    if (isPartner) return "Partner Access";
    if (isClient) return "Client Access";
    return "Standard Access";
  };

  return (
    <>
      {/* Overlay for mobile */}
      {open && (
        <div
          className="fixed inset-0  bg-opacity-50 z-40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static top-0 left-0 h-full w-64 bg-white shadow-xl border-r border-gray-200 z-50 transform transition-transform duration-300 ease-in-out
        ${open ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        {/* Sidebar Header */}
        <div className="flex justify-between items-center p-5 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent">
              {getSidebarTitle()}
            </h2>
            <p className="text-xs text-gray-500 mt-1">{getRoleVersion()}</p>
          </div>

          <button
            className="md:hidden text-2xl text-gray-500 hover:text-gray-700"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="p-4 space-y-1.5">
          {menu.map((item) => {
            const isActive = location.pathname === item.path || 
                            (item.path !== "/" && location.pathname.startsWith(item.path));
            
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 group
                  ${
                    isActive
                      ? "bg-blue-50 text-blue-700 font-semibold shadow-sm"
                      : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                  }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span className="text-sm">{item.name}</span>
                {isActive && (
                  <div className="ml-auto w-1 h-6 bg-blue-600 rounded-full"></div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200">
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
              {user?.fullName?.charAt(0) || user?.email?.charAt(0) || "U"}
            </div>
            <div className="text-xs text-gray-600">
              <p className="font-medium truncate max-w-[140px]">{user?.fullName || user?.email || "User"}</p>
              <p className="text-gray-500 text-xs">
                {isAdmin && "Administrator"}
                {isPartner && "Partner User"}
                {isClient && "Client User"}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;