import React from 'react';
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
  Badge
} from '@mui/material';
import { 
  AccountCircle, 
  Menu as MenuIcon,
  Notifications,
  Settings
} from '@mui/icons-material';

export const Navbar = ({ user, onLogout, onMenuClick, title = "Smart Attendance System" }) => {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const [notificationAnchor, setNotificationAnchor] = React.useState(null);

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
    onLogout();
  };

  const notifications = [
    "New student registration pending approval",
    "Low attendance alert for CS201",
    "System backup completed successfully"
  ];

  return (
    <AppBar position="static" elevation={1} sx={{ backgroundColor: 'white', color: '#1e293b' }}>
      <Toolbar>
        <IconButton
          edge="start"
          color="inherit"
          aria-label="menu"
          onClick={onMenuClick}
          sx={{ mr: 2, color: '#64748b' }}
        >
          <MenuIcon />
        </IconButton>
        
        <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold', color: '#1e293b' }}>
          {title}
        </Typography>

        {user && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* Notifications */}
            <IconButton
              size="large"
              aria-label="show notifications"
              color="inherit"
              onClick={handleNotificationMenu}
            >
              <Badge badgeContent={3} color="error">
                <Notifications sx={{ color: '#64748b' }} />
              </Badge>
            </IconButton>

            {/* User Menu */}
            <IconButton
              size="large"
              aria-label="account of current user"
              aria-controls="menu-appbar"
              aria-haspopup="true"
              onClick={handleMenu}
              color="inherit"
              sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
            >
              <Avatar 
                sx={{ 
                  width: 32, 
                  height: 32, 
                  backgroundColor: '#3b82f6',
                  fontSize: '14px'
                }}
              >
                {user.name?.charAt(0) || user.email?.charAt(0) || 'A'}
              </Avatar>
              <Typography variant="body2" sx={{ color: '#64748b', display: { xs: 'none', sm: 'block' } }}>
                {user.name || user.email}
              </Typography>
            </IconButton>

            {/* Notifications Menu */}
            <Menu
              id="notification-menu"
              anchorEl={notificationAnchor}
              open={Boolean(notificationAnchor)}
              onClose={handleClose}
              PaperProps={{
                sx: { width: 320, maxHeight: 400 }
              }}
            >
              <MenuItem disabled>
                <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                  Notifications (3)
                </Typography>
              </MenuItem>
              {notifications.map((notification, index) => (
                <MenuItem key={index} onClick={handleClose}>
                  <Typography variant="body2">{notification}</Typography>
                </MenuItem>
              ))}
              <MenuItem onClick={handleClose}>
                <Typography variant="body2" sx={{ color: '#3b82f6', textAlign: 'center', width: '100%' }}>
                  View All Notifications
                </Typography>
              </MenuItem>
            </Menu>

            {/* User Account Menu */}
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
              keepMounted
              transformOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
              open={Boolean(anchorEl)}
              onClose={handleClose}
            >
              <MenuItem onClick={handleClose}>
                <AccountCircle sx={{ mr: 1 }} />
                My Profile
              </MenuItem>
              <MenuItem onClick={handleClose}>
                <Settings sx={{ mr: 1 }} />
                Settings
              </MenuItem>
              <MenuItem onClick={handleLogout} sx={{ color: '#d32f2f' }}>
                Logout
              </MenuItem>
            </Menu>
          </Box>
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;