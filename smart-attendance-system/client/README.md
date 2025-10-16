# Smart Attendance System - Frontend

A modern React-based frontend for a Smart Attendance System that uses facial recognition and QR code scanning for automated attendance tracking.

## Features

- **Role-based Access Control**: Separate interfaces for Admin, Faculty, and Students
- **Facial Recognition**: Secure attendance marking with face verification
- **QR Code Scanning**: Quick attendance via QR codes
- **Real-time Dashboard**: Comprehensive statistics and analytics
- **Responsive Design**: Mobile-friendly Material-UI components
- **Attendance Tracking**: Detailed records and reporting

## User Roles

### Admin
- Manage users and subjects
- View system-wide attendance statistics
- Generate reports and analytics

### Faculty
- Create and manage classes
- Generate QR codes for attendance
- View student attendance records
- Manage subject assignments

### Students
- Mark attendance via QR scanning
- View personal attendance records
- Track attendance percentage
- Update personal profile

## Technology Stack

- **React 18**: Modern React with hooks
- **Material-UI**: Component library and theming
- **React Router**: Navigation and routing
- **Axios**: HTTP client for API calls
- **QR Scanner**: QR code scanning functionality
- **React Webcam**: Camera access for facial recognition

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd smart-attendance-system/client
   Install dependencies

bash
npm install
Environment Setup
Create a .env file in the client directory:

env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_FACE_API_URL=http://localhost:5001/api
Start the development server

bash
npm start
The application will open at http://localhost:3000

Project Structure
text
client/
├── public/                 # Static files
├── src/
│   ├── components/         # Reusable components
│   │   ├── common/        # Shared components
│   │   ├── auth/          # Authentication components
│   │   ├── admin/         # Admin-specific components
│   │   ├── faculty/       # Faculty-specific components
│   │   └── student/       # Student-specific components
│   ├── pages/             # Page layouts
│   ├── services/          # API and service functions
│   ├── utils/             # Utility functions and constants
│   ├── App.js             # Main application component
│   └── index.js           # Application entry point
└── package.json           # Dependencies and scripts
Available Scripts
npm start: Runs the app in development mode

npm test: Launches the test runner

npm run build: Builds the app for production

npm run eject: Ejects from Create React App (one-way operation)

API Integration
The frontend communicates with the backend API for all data operations. Key API endpoints include:

Authentication: /auth/login, /auth/register

Admin: /admin/* - User and subject management

Faculty: /faculty/* - QR generation and class management

Student: /student/* - Attendance marking and records

Common: /subjects - Subject data

Facial Recognition Integration
The system integrates with a facial recognition service for secure attendance marking:

Students verify their identity using webcam capture

Face data is sent to the recognition service

Upon successful verification, QR scanning is enabled

QR Code System
Faculty generates time-limited QR codes for classes

Students scan QR codes after face verification

Each QR code contains encrypted session data

QR codes expire after a configurable duration

Browser Support
Chrome 90+

Firefox 88+

Safari 14+

Edge 90+

Security Features
JWT-based authentication

Role-based route protection

Secure API communication

Face verification before attendance marking

QR code expiration and validation

Contributing
Fork the repository

Create a feature branch (git checkout -b feature/amazing-feature)

Commit changes (git commit -m 'Add amazing feature')

Push to branch (git push origin feature/amazing-feature)

Open a Pull Request

License
This project is licensed under the MIT License - see the LICENSE file for details.

Support
For support and questions, please contact:

Email: support@smartattendance.com

Documentation: API Documentation

Issue Tracker: GitHub Issues

Deployment
Production Build
bash
npm run build
The build folder contains optimized production files ready for deployment.

Environment Variables
Set production environment variables:

env
REACT_APP_API_URL=https://your-api-domain.com/api
REACT_APP_FACE_API_URL=https://your-face-api-domain.com/api
Deployment Platforms
Netlify: Connect GitHub repository for automatic deployments

Vercel: Zero-configuration deployment

AWS S3: Static website hosting

Firebase Hosting: Google's hosting service

