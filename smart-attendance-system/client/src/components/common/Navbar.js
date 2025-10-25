
// components/common/Navbar.js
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
  Settings,
  Logout
} from '@mui/icons-material';

export const Navbar = ({ 
  user, 
  onLogout, 
  onMenuClick, 
  onMenuToggle, // Accept both prop names
  title = "Smart Attendance System",
  showMenuButton = true 
}) => {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const [notificationAnchor, setNotificationAnchor] = React.useState(null);

  // Use either onMenuClick or onMenuToggle
  const handleMenuClick = onMenuClick || onMenuToggle;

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
    if (onLogout) {
      onLogout();
    }
  };

  const notifications = [
    "New student registration pending approval",
    "Low attendance alert for CS201",
    "System backup completed successfully"
  ];

  return (
    <AppBar position="static" elevation={1} sx={{ backgroundColor: 'white', color: '#1e293b' }}>
      <Toolbar>
        {/* Menu Button - Only show if handler provided and showMenuButton is true */}
        {handleMenuClick && showMenuButton && (
          <IconButton
            edge="start"
            color="inherit"
            aria-label="menu"
            onClick={handleMenuClick}
            sx={{ mr: 2, color: '#64748b' }}
          >
            <MenuIcon />
          </IconButton>
        )}
        
        <Typography 
          variant="h6" 
          component="div" 
          sx={{ 
            flexGrow: 1, 
            fontWeight: 'bold', 
            color: '#1e293b',
            fontSize: { xs: '1rem', sm: '1.25rem' }
          }}
        >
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
                {user.name?.charAt(0) || user.email?.charAt(0) || 'U'}
              </Avatar>
              <Typography 
                variant="body2" 
                sx={{ 
                  color: '#64748b', 
                  display: { xs: 'none', sm: 'block' },
                  maxWidth: '120px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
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
                  Notifications ({notifications.length})
                </Typography>
              </MenuItem>
              {notifications.map((notification, index) => (
                <MenuItem key={index} onClick={handleClose} sx={{ py: 1.5 }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontSize: '0.875rem' }}>
                      {notification}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {index === 0 ? '2 hours ago' : 
                       index === 1 ? '1 day ago' : 'Just now'}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
              <MenuItem onClick={handleClose} sx={{ justifyContent: 'center' }}>
                <Typography variant="body2" sx={{ color: '#3b82f6', fontWeight: 'medium' }}>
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
              PaperProps={{
                sx: { width: 200 }
              }}
            >
              <MenuItem onClick={handleClose}>
                <AccountCircle sx={{ mr: 1, fontSize: '20px' }} />
                <Typography variant="body2">My Profile</Typography>
              </MenuItem>
              <MenuItem onClick={handleClose}>
                <Settings sx={{ mr: 1, fontSize: '20px' }} />
                <Typography variant="body2">Settings</Typography>
              </MenuItem>
              <MenuItem onClick={handleLogout} sx={{ color: '#d32f2f' }}>
                <Logout sx={{ mr: 1, fontSize: '20px' }} />
                <Typography variant="body2">Logout</Typography>
              </MenuItem>
            </Menu>
          </Box>
        )}

        {/* Show logout button if user exists but menu isn't working */}
        {user && !onLogout && (
          <Button color="inherit" onClick={handleLogout}>
            Logout
          </Button>
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;