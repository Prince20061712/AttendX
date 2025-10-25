import React, { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import FacultySidebar from '../components/faculty/FacultySidebar';
import FacultyDashboard from '../components/faculty/Dashboard';
import FacultyProfile from '../components/faculty/Profile';
import AddStudent from '../components/faculty/AddStudent';
import GenerateQR from '../components/faculty/GenerateQR';
import AttendanceHistory from '../components/faculty/AttendanceHistory';
import facultyService from '../services/facultyService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import './FacultyPage.css';

const FacultyPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'profile', label: 'Your Profile', icon: '👤' },
    { id: 'add-student', label: 'Add Student', icon: '👨‍🎓' },
    { id: 'generate-qr', label: 'Generate QR Code', icon: '📱' },
    { id: 'attendance-history', label: 'Attendance History', icon: '📋' }
  ];

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await facultyService.getDashboardData();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tabId) => {
    console.log('Changing tab to:', tabId);
    setActiveTab(tabId);
    // Close sidebar on mobile after selection
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const toggleSidebar = () => {
    console.log('Toggling sidebar, current state:', sidebarOpen);
    setSidebarOpen(!sidebarOpen);
  };

  const handleSidebarClose = () => {
    console.log('Closing sidebar');
    setSidebarOpen(false);
  };

  const renderContent = () => {
    console.log('Rendering content for tab:', activeTab);
    
    switch (activeTab) {
      case 'dashboard':
        return <FacultyDashboard data={dashboardData} loading={loading} />;
      case 'profile':
        return <FacultyProfile user={user} />;
      case 'add-student':
        return <AddStudent />;
      case 'generate-qr':
        return <GenerateQR user={user} />;
      case 'attendance-history':
        return <AttendanceHistory />;
      default:
        return <FacultyDashboard data={dashboardData} loading={loading} />;
    }
  };

  return (
    <div className="faculty-page">
      <Navbar 
        user={user} 
        onLogout={onLogout} 
        onMenuToggle={toggleSidebar}
        title="Smart Attendance System - Faculty Portal"
        showMenuButton={true}
      />
      
      <div className="faculty-content-wrapper">
        {/* Sidebar - Single instance with responsive behavior */}
        <FacultySidebar
          user={user}
          open={sidebarOpen}
          onClose={handleSidebarClose}
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={handleTabChange}
        />
        
        {/* Main Content Area */}
        <main className="faculty-main-content">
          <div className="content-area">
            {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export default FacultyPage;