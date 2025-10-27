import React, { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import FacultySidebar from '../components/faculty/FacultySidebar';
import Dashboard from '../components/faculty/Dashboard'; // ✅ Correct import
import Profile from '../components/faculty/Profile';     // ✅ Correct import
import AddStudent from '../components/faculty/AddStudent';
import GenerateQR from '../components/faculty/GenerateQR';
import AttendanceHistory from '../components/faculty/AttendanceHistory';
import facultyService from '../services/facultyService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Box, useTheme, useMediaQuery } from '@mui/material';
import './FacultyPage.css';

const FacultyPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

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
      const data = await facultyService.getDashboardStats();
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
    if (isMobile) {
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
        return <Dashboard data={dashboardData} loading={loading} />;
      case 'profile':
        return <Profile user={user} />;
      case 'add-student':
        return <AddStudent />;
      case 'generate-qr':
        return <GenerateQR user={user} />;
      case 'attendance-history':
        return <AttendanceHistory />;
      default:
        return <Dashboard data={dashboardData} loading={loading} />;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar 
        user={user} 
        onLogout={onLogout} 
        onMenuToggle={toggleSidebar}
        title="Smart Attendance System - Faculty Portal"
        showMenuButton={true}
      />
      
      <Box sx={{ display: 'flex', flexGrow: 1 }}>
        {/* Sidebar */}
        <FacultySidebar
          user={user}
          open={sidebarOpen}
          onClose={handleSidebarClose}
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={handleTabChange}
        />
        
        {/* Main Content Area */}
        <Box 
          component="main" 
          sx={{ 
            flexGrow: 1,
            p: 3,
            ml: { lg: 0 },
            width: { lg: `calc(100% - 280px)` },
            backgroundColor: '#f5f5f5',
            minHeight: 'calc(100vh - 64px)'
          }}
        >
          <Box sx={{ maxWidth: '1200px', mx: 'auto' }}>
            {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default FacultyPage;