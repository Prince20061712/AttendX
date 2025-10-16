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
  Box
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Subject as SubjectIcon,
  QrCodeScanner as QrCodeIcon,
  Assignment as AssignmentIcon,
  AccountCircle as ProfileIcon
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

export const Sidebar = ({ user, open, onClose, width = 240 }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const getMenuItems = () => {
    const baseItems = [
      {
        text: 'Dashboard',
        icon: <DashboardIcon />,
        path: `/${user?.role}`
      },
      {
        text: 'Profile',
        icon: <ProfileIcon />,
        path: `/${user?.role}/profile`
      }
    ];

    if (user?.role === 'admin') {
      return [
        ...baseItems,
        {
          text: 'Manage Users',
          icon: <PeopleIcon />,
          path: '/admin/users'
        },
        {
          text: 'Manage Subjects',
          icon: <SubjectIcon />,
          path: '/admin/subjects'
        },
        {
          text: 'View Attendance',
          icon: <AssignmentIcon />,
          path: '/admin/attendance'
        }
      ];
    } else if (user?.role === 'faculty') {
      return [
        ...baseItems,
        {
          text: 'Generate QR',
          icon: <QrCodeIcon />,
          path: '/faculty/generate-qr'
        },
        {
          text: 'Add Students',
          icon: <PeopleIcon />,
          path: '/faculty/students'
        },
        {
          text: 'View Attendance',
          icon: <AssignmentIcon />,
          path: '/faculty/attendance'
        }
      ];
    } else if (user?.role === 'student') {
      return [
        ...baseItems,
        {
          text: 'Scan QR',
          icon: <QrCodeIcon />,
          path: '/student/scan-qr'
        },
        {
          text: 'Attendance',
          icon: <AssignmentIcon />,
          path: '/student/attendance'
        }
      ];
    }

    return baseItems;
  };

  const handleNavigation = (path) => {
    navigate(path);
    onClose();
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
        display: { xs: 'block', sm: 'block' },
        '& .MuiDrawer-paper': { boxSizing: 'border-box', width },
      }}
    >
      <Box sx={{ width, padding: 2 }}>
        <Typography variant="h6" noWrap component="div">
          Menu
        </Typography>
      </Box>
      <Divider />
      
      <List>
        {getMenuItems().map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => handleNavigation(item.path)}
            >
              <ListItemIcon>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Drawer>
  );
};

export default Sidebar;