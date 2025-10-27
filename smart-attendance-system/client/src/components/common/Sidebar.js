import React from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  Divider,
  Typography,
  Box,
  Avatar,
  Chip,
  useTheme,
  Tooltip
} from '@mui/material';
import {
  Dashboard,
  People,
  Subject,
  Assignment,
  Analytics,
  Settings,
  School,
  CalendarToday
} from '@mui/icons-material';

const getRoleBasedItems = (role) => {
  const baseItems = {
    admin: [
      { id: 'dashboard', label: 'Dashboard', icon: <Dashboard />, badge: null },
      { id: 'users', label: 'User Management', icon: <People />, badge: '3 new' },
      { id: 'subjects', label: 'Subject Management', icon: <Subject />, badge: null },
      { id: 'attendance', label: 'Attendance Overview', icon: <Assignment />, badge: '12 low' },
      { id: 'reports', label: 'Reports & Analytics', icon: <Analytics />, badge: 'new' },
      { id: 'settings', label: 'System Settings', icon: <Settings />, badge: null },
    ],
    faculty: [
      { id: 'dashboard', label: 'Dashboard', icon: <Dashboard />, badge: null },
      { id: 'subjects', label: 'My Subjects', icon: <Subject />, badge: '2 updates' },
      { id: 'attendance', label: 'Mark Attendance', icon: <Assignment />, badge: null },
      { id: 'students', label: 'Student List', icon: <People />, badge: null },
      { id: 'reports', label: 'Class Reports', icon: <Analytics />, badge: null },
    ],
    student: [
      { id: 'dashboard', label: 'Dashboard', icon: <Dashboard />, badge: null },
      { id: 'attendance', label: 'My Attendance', icon: <Assignment />, badge: null },
      { id: 'timetable', label: 'Timetable', icon: <CalendarToday />, badge: null },
      { id: 'subjects', label: 'My Subjects', icon: <School />, badge: null },
      { id: 'profile', label: 'My Profile', icon: <People />, badge: null },
    ]
  };

  return baseItems[role] || baseItems.admin;
};

export const Sidebar = ({ 
  user, 
  open, 
  onClose, 
  items, 
  activeItem, 
  onItemClick,
  width = 280,
  variant = ""
}) => {
  const theme = useTheme();
  
  const menuItems = items || getRoleBasedItems(user?.role || 'admin');

  const handleItemClick = (itemId) => {
    onItemClick?.(itemId);
    onClose?.();
  };

  const getBadgeColor = (badge) => {
    if (badge?.includes('new')) return theme.palette.success.main;
    if (badge?.includes('low')) return theme.palette.error.main;
    if (badge?.includes('updates')) return theme.palette.warning.main;
    return theme.palette.info.main;
  };

  const getRoleDisplayName = (role) => {
    const roleMap = {
      admin: 'Administrator',
      faculty: 'Faculty Member',
      student: 'Student'
    };
    return roleMap[role] || 'User';
  };

  return (
    <Drawer
      variant={variant}
      open={open}
      onClose={onClose}
      ModalProps={{
        keepMounted: true,
      }}
      sx={{
        '& .MuiDrawer-paper': { 
          boxSizing: 'border-box', 
          width,
          background: theme.palette.mode === 'dark' 
            ? 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)'
            : 'linear-gradient(180deg, #1e40af 0%, #1e3a8a 100%)',
          color: 'white',
          borderRight: 'none',
          boxShadow: theme.shadows[8],
        },
      }}
    >
      {/* Header Section */}
      <Box sx={{ padding: 3, textAlign: 'center', borderBottom: `1px solid ${theme.palette.mode === 'dark' ? '#334155' : 'rgba(255,255,255,0.2)'}` }}>
        <Avatar 
          sx={{ 
            width: 64, 
            height: 64, 
            margin: '0 auto 16px',
            backgroundColor: theme.palette.mode === 'dark' ? '#3b82f6' : '#60a5fa',
            fontSize: '24px',
            fontWeight: 'bold',
            boxShadow: theme.shadows[4]
          }}
        >
          {user?.name?.charAt(0)?.toUpperCase() || 'A'}
        </Avatar>
        
        <Typography variant="h6" component="div" sx={{ fontWeight: 'bold', color: 'white' }}>
          {user?.name || 'User Name'}
        </Typography>
        
        {user && (
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mt: 0.5 }}>
            {user.email}
          </Typography>
        )}
        
        <Chip 
          label={getRoleDisplayName(user?.role || 'admin')} 
          size="small" 
          sx={{ 
            mt: 1.5, 
            backgroundColor: theme.palette.mode === 'dark' ? '#3b82f6' : '#60a5fa',
            color: 'white',
            fontWeight: 'bold',
            fontSize: '0.75rem'
          }} 
        />
      </Box>
      
      {/* Navigation Items */}
      <List sx={{ padding: 2, flexGrow: 1 }}>
        {menuItems.map((item) => (
          <ListItem key={item.id} disablePadding sx={{ mb: 0.5 }}>
            <Tooltip title={item.label} placement="right" arrow>
              <ListItemButton
                selected={activeItem === item.id}
                onClick={() => handleItemClick(item.id)}
                sx={{
                  borderRadius: '12px',
                  padding: '12px 16px',
                  marginBottom: '4px',
                  '&.Mui-selected': {
                    backgroundColor: theme.palette.mode === 'dark' ? '#3b82f6' : '#60a5fa',
                    color: 'white',
                    '&:hover': {
                      backgroundColor: theme.palette.mode === 'dark' ? '#2563eb' : '#3b82f6',
                    },
                    '& .MuiListItemIcon-root': {
                      color: 'white',
                    }
                  },
                  '&:hover': {
                    backgroundColor: theme.palette.mode === 'dark' ? '#334155' : 'rgba(255,255,255,0.1)',
                  },
                  transition: 'all 0.2s ease-in-out',
                }}
              >
                <ListItemIcon sx={{ 
                  color: activeItem === item.id ? 'white' : 'rgba(255,255,255,0.8)',
                  minWidth: '40px'
                }}>
                  {item.icon}
                </ListItemIcon>
                
                <ListItemText 
                  primary={item.label} 
                  sx={{
                    '& .MuiListItemText-primary': {
                      fontWeight: activeItem === item.id ? '600' : '400',
                      fontSize: '0.875rem'
                    }
                  }}
                />
                
                {item.badge && (
                  <Chip 
                    label={item.badge} 
                    size="small" 
                    sx={{ 
                      backgroundColor: getBadgeColor(item.badge),
                      color: 'white',
                      fontSize: '0.625rem',
                      height: '20px',
                      minWidth: '20px',
                      fontWeight: 'bold'
                    }} 
                  />
                )}
              </ListItemButton>
            </Tooltip>
          </ListItem>
        ))}
      </List>

      {/* Footer Section */}
      <Box sx={{ padding: 2, borderTop: `1px solid ${theme.palette.mode === 'dark' ? '#334155' : 'rgba(255,255,255,0.2)'}` }}>
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', display: 'block' }}>
            Smart Attendance System
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block', mt: 0.5 }}>
            v2.1.0 • © 2024
          </Typography>
        </Box>
      </Box>
    </Drawer>
  );
};

export default Sidebar;