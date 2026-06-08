import React from 'react';
import Sidebar from './Sidebar';

const DashboardLayout = ({ children, userRole, userName, userEmail }) => {
  return (
    <div className="bg-slate-950 min-h-screen">
      <Sidebar userRole={userRole} userName={userName} userEmail={userEmail} />
      <main className="ml-64 p-7 min-h-screen">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;
