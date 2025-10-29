import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Badge,
  Chip,
  useTheme,
  useMediaQuery
} from '@mui/material';
import { 
  AccountCircle, 
  Menu as MenuIcon,
  Notifications,
  Settings,
  Logout,
  Brightness4,
  Brightness7
} from '@mui/icons-material';

export const Navbar = ({ 
  user, 
  onLogout, 
  onMenuToggle,
  title = "Smart Attendance System",
  showMenuButton = true,
  onThemeToggle,
  darkMode = false,
  elevation = 1,
  position = "static",
  sidebarOpen = false
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);

  const handleMenu = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleNotificationMenu = (event) => {
    setNotificationAnchor(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setNotificationAnchor(null);
  };

  const handleLogout = () => {
    handleClose();
    onLogout?.();
  };

  const notifications = [
    { 
      id: 1, 
      message: "New student registration pending approval", 
      time: "2 hours ago",
      type: "warning"
    },
    { 
      id: 2, 
      message: "Low attendance alert for CS201", 
      time: "1 day ago",
      type: "error"
    },
    { 
      id: 3, 
      message: "System backup completed successfully", 
      time: "Just now",
      type: "success"
    }
  ];

  const getNotificationIconColor = (type) => {
    switch (type) {
      case 'error': return theme.palette.error.main;
      case 'warning': return theme.palette.warning.main;
      case 'success': return theme.palette.success.main;
      default: return theme.palette.info.main;
    }
  };

  return (
    <AppBar 
      position={position} 
      elevation={elevation}
      sx={{ 
        backgroundColor: 'background.paper',
        color: 'text.primary',
        borderBottom: `1px solid ${theme.palette.divider}`,
        backdropFilter: 'blur(10px)',
        zIndex: (theme) => theme.zIndex.drawer + 1,
      }}
    >
      <Toolbar sx={{ minHeight: { xs: 56, sm: 64 } }}>
        {/* Menu Button */}
        {onMenuToggle && showMenuButton && (
          <IconButton
            edge="start"
            color="inherit"
            aria-label="menu"
            onClick={onMenuToggle}
            sx={{ 
              mr: 2, 
              color: 'text.secondary',
              '&:hover': {
                backgroundColor: theme.palette.action.hover,
              },
              transform: sidebarOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.3s ease',
            }}
          >
            {sidebarOpen ? (
              <Box
                sx={{
                  width: 24,
                  height: 24,
                  position: 'relative',
                  '&::before, &::after': {
                    content: '""',
                    position: 'absolute',
                    width: '70%',
                    height: 2,
                    backgroundColor: 'currentColor',
                    top: '50%',
                    left: '15%',
                    borderRadius: 1,
                  },
                  '&::before': {
                    transform: 'rotate(45deg)',
                  },
                  '&::after': {
                    transform: 'rotate(-45deg)',
                  },
                }}
              />
            ) : (
              <MenuIcon />
            )}
          </IconButton>
        )}
        
        {/* Title */}
        <Typography 
          variant="h6" 
          component="div" 
          sx={{ 
            flexGrow: 1, 
            fontWeight: 'bold', 
            fontSize: { xs: '1rem', sm: '1.25rem' },
            background: theme.palette.mode === 'dark' 
              ? 'linear-gradient(45deg, #90caf9, #bb86fc)'
              : 'linear-gradient(45deg, #1976d2, #7b1fa2)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          {title}
        </Typography>

        {user && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* Theme Toggle */}
            {onThemeToggle && (
              <IconButton
                size="small"
                onClick={onThemeToggle}
                color="inherit"
                sx={{
                  '&:hover': {
                    backgroundColor: theme.palette.action.hover,
                  }
                }}
              >
                {darkMode ? <Brightness7 /> : <Brightness4 />}
              </IconButton>
            )}

            {/* Notifications */}
            <IconButton
              size="medium"
              aria-label="notifications"
              color="inherit"
              onClick={handleNotificationMenu}
              sx={{
                '&:hover': {
                  backgroundColor: theme.palette.action.hover,
                }
              }}
            >
              <Badge badgeContent={notifications.length} color="error" variant="dot">
                <Notifications />
              </Badge>
            </IconButton>

            {/* User Menu */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 'medium' }}>
                  {user.name || 'User'}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {user.role ? `${user.role.charAt(0).toUpperCase()}${user.role.slice(1)}` : 'User'}
                </Typography>
              </Box>
              
              <IconButton
                size="medium"
                aria-label="user menu"
                onClick={handleMenu}
                sx={{
                  '&:hover': {
                    backgroundColor: theme.palette.action.hover,
                  }
                }}
              >
                <Avatar 
                  sx={{ 
                    width: 32, 
                    height: 32, 
                    backgroundColor: theme.palette.primary.main,
                    fontSize: '14px',
                    fontWeight: 'bold'
                  }}
                >
                  {user.name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase() || 'U'}
                </Avatar>
              </IconButton>
            </Box>

            {/* Notifications Menu */}
            <Menu
              anchorEl={notificationAnchor}
              open={Boolean(notificationAnchor)}
              onClose={handleClose}
              PaperProps={{
                sx: { 
                  width: 360, 
                  maxHeight: 400,
                  mt: 1.5
                }
              }}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem disabled sx={{ py: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                  Notifications ({notifications.length})
                </Typography>
              </MenuItem>
              
              {notifications.map((notification) => (
                <MenuItem key={notification.id} onClick={handleClose} sx={{ py: 1.5 }}>
                  <Box sx={{ width: '100%' }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box
                        sx={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          backgroundColor: getNotificationIconColor(notification.type),
                          mt: 0.75,
                          flexShrink: 0
                        }}
                      />
                      <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="body2" sx={{ fontSize: '0.875rem', lineHeight: 1.3 }}>
                          {notification.message}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.5 }}>
                          {notification.time}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </MenuItem>
              ))}
              
              <MenuItem onClick={handleClose} sx={{ justifyContent: 'center', py: 1.5 }}>
                <Typography variant="body2" sx={{ color: 'primary.main', fontWeight: 'medium' }}>
                  View All Notifications
                </Typography>
              </MenuItem>
            </Menu>

            {/* User Account Menu */}
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleClose}
              PaperProps={{
                sx: { 
                  width: 220,
                  mt: 1.5
                }
              }}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem onClick={handleClose} sx={{ py: 1.5 }}>
                <AccountCircle sx={{ mr: 2, fontSize: '20px', color: 'text.secondary' }} />
                <Typography variant="body2">My Profile</Typography>
              </MenuItem>
              
              <MenuItem onClick={handleClose} sx={{ py: 1.5 }}>
                <Settings sx={{ mr: 2, fontSize: '20px', color: 'text.secondary' }} />
                <Typography variant="body2">Settings</Typography>
              </MenuItem>
              
              <MenuItem onClick={handleLogout} sx={{ py: 1.5, color: 'error.main' }}>
                <Logout sx={{ mr: 2, fontSize: '20px' }} />
                <Typography variant="body2">Logout</Typography>
              </MenuItem>
            </Menu>
          </Box>
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;