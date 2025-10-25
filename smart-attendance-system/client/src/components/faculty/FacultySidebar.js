// components/faculty/FacultySidebar.js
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
  useMediaQuery
} from '@mui/material';

const FacultySidebar = ({ 
  user, 
  open, 
  onClose, 
  items = [], 
  activeItem, 
  onItemClick,
  width = 280 
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  
  const facultyItems = [
    { 
      id: 'dashboard', 
      label: 'Dashboard', 
      icon: '📊',
      badge: null
    },
    { 
      id: 'profile', 
      label: 'Your Profile', 
      icon: '👤',
      badge: null
    },
    { 
      id: 'add-student', 
      label: 'Add Student', 
      icon: '👨‍🎓',
      badge: null
    },
    { 
      id: 'generate-qr', 
      label: 'Generate QR Code', 
      icon: '📱',
      badge: null
    },
    { 
      id: 'attendance-history', 
      label: 'Attendance History', 
      icon: '📋',
      badge: null
    }
  ];

  const menuItems = items.length > 0 ? items : facultyItems;

  const handleItemClick = (itemId) => {
    console.log('🖱️ Faculty sidebar item clicked:', itemId);
    if (onItemClick) {
      onItemClick(itemId);
    }
    // Close sidebar on mobile after selection
    if (isMobile && onClose) {
      onClose();
    }
  };

  const renderIcon = (icon) => {
    if (typeof icon === 'string') {
      return <span style={{ fontSize: '20px' }}>{icon}</span>;
    }
    return icon;
  };

  // Drawer content
  const drawerContent = (
    <>
      {/* Header Section */}
      <Box sx={{ padding: 3, textAlign: 'center', borderBottom: '1px solid #334155' }}>
        <Avatar 
          sx={{ 
            width: 60, 
            height: 60, 
            margin: '0 auto 12px',
            backgroundColor: '#10b981',
            fontSize: '24px'
          }}
        >
          {user?.name?.charAt(0) || user?.email?.charAt(0) || 'F'}
        </Avatar>
        <Typography variant="h6" component="div" sx={{ fontWeight: 'bold', color: 'white' }}>
          Faculty Panel
        </Typography>
        {user && (
          <Typography variant="body2" sx={{ color: '#94a3b8', mt: 0.5 }}>
            {user.name || user.email}
          </Typography>
        )}
        <Chip 
          label="Faculty" 
          size="small" 
          sx={{ 
            mt: 1, 
            backgroundColor: '#10b981', 
            color: 'white',
            fontWeight: 'bold'
          }} 
        />
      </Box>
      
      {/* Navigation Items */}
      <List sx={{ padding: 2, flexGrow: 1 }}>
        {menuItems.map((item) => (
          <ListItem key={item.id} disablePadding sx={{ mb: 1 }}>
            <ListItemButton
              selected={activeItem === item.id}
              onClick={() => handleItemClick(item.id)}
              sx={{
                borderRadius: '8px',
                padding: '12px 16px',
                '&.Mui-selected': {
                  backgroundColor: '#10b981',
                  color: 'white',
                  '&:hover': {
                    backgroundColor: '#059669',
                  },
                  '& .MuiListItemIcon-root': {
                    color: 'white',
                  }
                },
                '&:hover': {
                  backgroundColor: '#334155',
                },
              }}
            >
              <ListItemIcon sx={{ 
                color: activeItem === item.id ? 'white' : '#94a3b8',
                minWidth: '40px'
              }}>
                {renderIcon(item.icon)}
              </ListItemIcon>
              <ListItemText 
                primary={item.label} 
                sx={{
                  '& .MuiListItemText-primary': {
                    fontWeight: activeItem === item.id ? '600' : '400',
                    fontSize: '14px'
                  }
                }}
              />
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      {/* Footer Section */}
      <Box sx={{ padding: 2, borderTop: '1px solid #334155' }}>
        <Typography variant="body2" sx={{ color: '#94a3b8', textAlign: 'center' }}>
          Smart Attendance v1.0
        </Typography>
        <Typography variant="caption" sx={{ color: '#64748b', textAlign: 'center', display: 'block', mt: 0.5 }}>
          Faculty Portal
        </Typography>
      </Box>
    </>
  );

  return (
    <>
      {/* Mobile/Tablet Drawer */}
      <Drawer
        variant="temporary"
        open={open && isMobile}
        onClose={onClose}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': { 
            boxSizing: 'border-box', 
            width,
            backgroundColor: '#1e293b',
            color: 'white',
            borderRight: 'none',
            background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)'
          },
        }}
      >
        {drawerContent}
      </Drawer>

      {/* Desktop Permanent Drawer */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', lg: 'block' },
          '& .MuiDrawer-paper': { 
            boxSizing: 'border-box', 
            width,
            backgroundColor: '#1e293b',
            color: 'white',
            borderRight: 'none',
            background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
            position: 'fixed',
            height: '100vh',
            overflow: 'auto'
          },
        }}
        open
      >
        {drawerContent}
      </Drawer>
    </>
  );
};

export default FacultySidebar;