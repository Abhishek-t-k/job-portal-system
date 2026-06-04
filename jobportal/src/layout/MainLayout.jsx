import Sidebar from "../Component/Sidebar";
import Navbar from "../Component/Navbar";
import { Outlet } from "react-router-dom";
import { useState } from "react";
import ChatWidget from "../Component/ChatWidget";

function MainLayout() {
  const [open, setOpen] = useState(false);
  
  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar open={open} setOpen={setOpen} />
      
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onMenuClick={() => setOpen(true)} />
        
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">
            <Outlet />
          </div>
        </main>
        <ChatWidget />
      </div>
    </div>
  );
}

export default MainLayout;