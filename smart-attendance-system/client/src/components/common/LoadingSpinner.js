// client/src/components/common/LoadingSpinner.js
import React from 'react';
import { 
  CircularProgress, 
  Box, 
  Typography, 
  Fade,
  useTheme
} from '@mui/material';

const LoadingSpinner = ({ 
  size = 'medium', 
  message = 'Loading...', 
  subMessage,
  overlay = false,
  fullScreen = false 
}) => {
  const theme = useTheme();
  
  const getSize = () => {
    switch (size) {
      case 'small': return 24;
      case 'large': return 48;
      case 'xlarge': return 64;
      default: return 32;
    }
  };

  const getThickness = () => {
    switch (size) {
      case 'small': return 3.6;
      case 'large': return 4.8;
      case 'xlarge': return 5.4;
      default: return 4.2;
    }
  };

  const spinnerContent = (
    <Fade in timeout={800}>
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        padding={4}
        sx={{
          ...(overlay && {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            borderRadius: 2,
            boxShadow: theme.shadows[8],
            border: `1px solid ${theme.palette.divider}`,
          }),
          ...(fullScreen && {
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'background.paper',
            zIndex: theme.zIndex.modal,
          })
        }}
      >
        <CircularProgress 
          size={getSize()} 
          thickness={getThickness()}
          sx={{ 
            color: theme.palette.primary.main,
            mb: message || subMessage ? 2 : 0
          }} 
        />
        
        {(message || subMessage) && (
          <Box textAlign="center">
            {message && (
              <Typography 
                variant={size === 'xlarge' ? 'h6' : 'body1'} 
                color="text.primary" 
                fontWeight="medium"
                gutterBottom={!!subMessage}
              >
                {message}
              </Typography>
            )}
            {subMessage && (
              <Typography 
                variant="body2" 
                color="text.secondary"
                sx={{ opacity: 0.8 }}
              >
                {subMessage}
              </Typography>
            )}
          </Box>
        )}
      </Box>
    </Fade>
  );

  if (fullScreen) {
    return spinnerContent;
  }

  return spinnerContent;
};

// Additional specialized loading components
export const PageLoadingSpinner = ({ message = 'Loading page...' }) => (
  <Box
    display="flex"
    justifyContent="center"
    alignItems="center"
    minHeight="60vh"
  >
    <LoadingSpinner 
      size="large" 
      message={message}
      subMessage="Please wait while we load your content"
    />
  </Box>
);

export const InlineLoadingSpinner = ({ message }) => (
  <LoadingSpinner 
    size="small" 
    message={message}
    overlay
  />
);

// Provide both named and default exports for compatibility
export { LoadingSpinner };
export default LoadingSpinner;