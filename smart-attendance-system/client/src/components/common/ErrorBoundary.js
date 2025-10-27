// client/src/components/common/ErrorBoundary.js
import React from 'react';
import { 
  Box, 
  Typography, 
  Button, 
  Paper,
  Alert,
  Collapse,
  IconButton,
  useTheme
} from '@mui/material';
import {
  Refresh,
  Home,
  BugReport,
  Close,
  Warning
} from '@mui/icons-material';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null, 
      errorInfo: null,
      showDetails: false 
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
    
    // Log to error reporting service
    console.error('Error caught by boundary:', error, errorInfo);
    
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ 
      hasError: false, 
      error: null, 
      errorInfo: null,
      showDetails: false 
    });
    
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  toggleDetails = () => {
    this.setState(prev => ({ showDetails: !prev.showDetails }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          minHeight="100vh"
          padding={3}
          sx={{
            background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
          }}
        >
          <Paper
            elevation={8}
            sx={{
              padding: 4,
              maxWidth: 600,
              width: '100%',
              textAlign: 'center',
              borderRadius: 3,
              background: 'white',
            }}
          >
            {/* Error Icon */}
            <Box sx={{ mb: 3 }}>
              <Warning 
                sx={{ 
                  fontSize: 64, 
                  color: 'error.main',
                  opacity: 0.8 
                }} 
              />
            </Box>

            {/* Main Message */}
            <Typography 
              variant="h4" 
              color="error" 
              gutterBottom
              fontWeight="bold"
            >
              Something Went Wrong
            </Typography>
            
            <Typography 
              variant="body1" 
              color="text.secondary" 
              paragraph
              sx={{ mb: 3 }}
            >
              We encountered an unexpected error. Our team has been notified and we're working to fix it.
            </Typography>

            {/* Action Buttons */}
            <Box sx={{ mb: 3, display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                color="primary"
                onClick={this.handleReload}
                startIcon={<Refresh />}
                size="large"
              >
                Reload Page
              </Button>
              
              <Button
                variant="outlined"
                onClick={this.handleReset}
                size="large"
              >
                Try Again
              </Button>
              
              <Button
                variant="text"
                onClick={this.handleGoHome}
                startIcon={<Home />}
                size="large"
              >
                Go Home
              </Button>
            </Box>

            {/* Error Details Toggle */}
            {process.env.NODE_ENV === 'development' && (
              <Box>
                <Button
                  variant="text"
                  onClick={this.toggleDetails}
                  startIcon={<BugReport />}
                  size="small"
                  sx={{ mb: 2 }}
                >
                  {this.state.showDetails ? 'Hide' : 'Show'} Technical Details
                </Button>

                <Collapse in={this.state.showDetails}>
                  <Alert 
                    severity="error"
                    sx={{ 
                      textAlign: 'left',
                      '& .MuiAlert-message': { width: '100%' }
                    }}
                    action={
                      <IconButton
                        aria-label="close"
                        color="inherit"
                        size="small"
                        onClick={this.toggleDetails}
                      >
                        <Close fontSize="inherit" />
                      </IconButton>
                    }
                  >
                    <Typography variant="subtitle2" gutterBottom>
                      Error: {this.state.error?.toString()}
                    </Typography>
                    
                    <Typography 
                      variant="caption" 
                      component="pre" 
                      sx={{ 
                        whiteSpace: 'pre-wrap',
                        fontSize: '0.75rem',
                        mt: 1,
                        backgroundColor: 'rgba(0,0,0,0.05)',
                        padding: 1,
                        borderRadius: 1,
                        overflow: 'auto',
                        maxHeight: 200
                      }}
                    >
                      {this.state.errorInfo?.componentStack}
                    </Typography>
                  </Alert>
                </Collapse>
              </Box>
            )}

            {/* Support Contact */}
            <Typography 
              variant="caption" 
              color="text.secondary"
              sx={{ mt: 3, display: 'block' }}
            >
              If the problem persists, please contact support.
            </Typography>
          </Paper>
        </Box>
      );
    }

    return this.props.children;
  }
}

// Additional error display component for non-boundary use
export const ErrorDisplay = ({ error, onRetry, title = "Error" }) => (
  <Alert 
    severity="error" 
    sx={{ mb: 2 }}
    action={
      onRetry && (
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      )
    }
  >
    <Typography variant="subtitle2" gutterBottom>
      {title}
    </Typography>
    <Typography variant="body2">
      {error?.message || 'An unexpected error occurred'}
    </Typography>
  </Alert>
);

// Export as named export to avoid ambiguous default/named conflicts
export { ErrorBoundary };