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
  Chip
} from '@mui/material';

export const Sidebar = ({ 
  user, 
  open, 
  onClose, 
  items = [], 
  activeItem, 
  onItemClick,
  width = 280 
}) => {
  // Enhanced default items with badges and status
  const defaultItems = [
    { 
      id: 'dashboard', 
      label: 'Dashboard', 
      icon: '📊',
      badge: null
    },
    { 
      id: 'add-users', 
      label: 'User Management', 
      icon: '👥',
      badge: '3 new'
    },
    { 
      id: 'add-subjects', 
      label: 'Subject Management', 
      icon: '📚',
      badge: null
    },
    { 
      id: 'view-attendance', 
      label: 'Attendance View', 
      icon: '📋',
      badge: '12 low'
    },
    { 
      id: 'reports', 
      label: 'Reports & Analytics', 
      icon: '📈',
      badge: 'new'
    },
    { 
      id: 'settings', 
      label: 'System Settings', 
      icon: '⚙️',
      badge: null
    }
  ];

  const menuItems = items.length > 0 ? items : defaultItems;

  const handleItemClick = (itemId) => {
    if (onItemClick) {
      onItemClick(itemId);
    }
  };

  const renderIcon = (icon) => {
    if (typeof icon === 'string') {
      return <span style={{ fontSize: '20px' }}>{icon}</span>;
    }
    return icon;
  };

  const getBadgeColor = (badge) => {
    if (badge?.includes('new')) return '#1976d2';
    if (badge?.includes('low')) return '#d32f2f';
    return '#ed6c02';
  };

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{
        keepMounted: true,
      }}
      sx={{
        display: { xs: 'block', lg: 'block' },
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
      {/* Header Section */}
      <Box sx={{ padding: 3, textAlign: 'center', borderBottom: '1px solid #334155' }}>
        <Avatar 
          sx={{ 
            width: 60, 
            height: 60, 
            margin: '0 auto 12px',
            backgroundColor: '#3b82f6',
            fontSize: '24px'
          }}
        >
          {user?.name?.charAt(0) || 'A'}
        </Avatar>
        <Typography variant="h6" component="div" sx={{ fontWeight: 'bold', color: 'white' }}>
          Admin Panel
        </Typography>
        {user && (
          <Typography variant="body2" sx={{ color: '#94a3b8', mt: 0.5 }}>
            {user.name || user.email}
          </Typography>
        )}
        <Chip 
          label="Administrator" 
          size="small" 
          sx={{ 
            mt: 1, 
            backgroundColor: '#3b82f6', 
            color: 'white',
            fontWeight: 'bold'
          }} 
        />
      </Box>
      
      {/* Navigation Items */}
      <List sx={{ padding: 2 }}>
        {menuItems.map((item) => (
          <ListItem key={item.id} disablePadding sx={{ mb: 1 }}>
            <ListItemButton
              selected={activeItem === item.id}
              onClick={() => handleItemClick(item.id)}
              sx={{
                borderRadius: '8px',
                padding: '12px 16px',
                '&.Mui-selected': {
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  '&:hover': {
                    backgroundColor: '#2563eb',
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
              {item.badge && (
                <Chip 
                  label={item.badge} 
                  size="small" 
                  sx={{ 
                    backgroundColor: getBadgeColor(item.badge),
                    color: 'white',
                    fontSize: '10px',
                    height: '20px'
                  }} 
                />
              )}
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      {/* Footer Section */}
      <Box sx={{ padding: 2, marginTop: 'auto', borderTop: '1px solid #334155' }}>
        <Typography variant="body2" sx={{ color: '#94a3b8', textAlign: 'center' }}>
          Smart Attendance v1.0
        </Typography>
        <Typography variant="caption" sx={{ color: '#64748b', textAlign: 'center', display: 'block', mt: 0.5 }}>
          © 2024 All rights reserved
        </Typography>
      </Box>
    </Drawer>
  );
};

export default Sidebar;