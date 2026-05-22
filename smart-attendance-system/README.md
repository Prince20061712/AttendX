## 3. README.md (Main Project Documentation)
```markdown
# Smart Attendance System

A comprehensive web-based attendance management system with facial recognition and QR code scanning capabilities.

## Features

#### 👥 Multi-Role System
- **Admin**: Manage users, subjects, and view attendance reports
- **Faculty**: Generate QR codes, mark attendance, view analytics
- **Student**: Scan QR codes with face verification, view attendance records

##  🔐 Secure Authentication
- JWT-based authentication
- Role-based access control
- Facial recognition for student verification
- Secure password hashing with bcrypt

## 📊 Advanced Attendance Tracking
- QR code-based attendance with time and location constraints
- Real-time face verification to prevent proxy attendance
- Comprehensive reporting and analytics
- Export functionality for attendance data

### 📱 Responsive Design
- Mobile-friendly interface
- Progressive Web App (PWA) capabilities
- Cross-browser compatibility

## Technology Stack

### Frontend
- **React** - UI framework
- **Material-UI** - Component library
- **React Router** - Navigation
- **Axios** - HTTP client
- **FaceAPI.js** - Face recognition (client-side)

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **JWT** - Authentication
- **Redis** - Caching (optional)

### Additional Tools
- **QR Code Generation** - For attendance codes
- **Geolocation API** - For location verification
- **Webcam API** - For face scanning

## Installation

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- Redis (optional, for caching)

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/smart-attendance-system.git
   cd smart-attendance-system
Setup Backend

bash
cd server
npm install
cp .env.example .env
# Edit .env with your configuration
Setup Frontend

bash
cd ../client
npm install
cp .env.example .env
# Edit .env with your configuration
Start MongoDB

bash
# Start the local MongoDB Community service on this Mac
launchctl kickstart -k gui/$(id -u)/com.mongodb.community

# Verify that MongoDB is listening on localhost:27017
lsof -nP -iTCP:27017 -sTCP:LISTEN

# If you installed MongoDB through Homebrew instead, you can use:
brew services start mongodb-community@8.3
Run the Application

bash
# Terminal 1 - Backend
cd server
npm run dev

# Terminal 2 - Frontend
cd client
npm start
Access the Application

Frontend: http://localhost:3000

Backend API: http://localhost:5000

Usage
For Admins
Login with admin credentials

Add subjects through the "Add Subject" interface

Manage users (students and faculty)

View attendance reports and analytics

Export attendance data

For Faculty
Login with faculty credentials

Complete your profile with subject assignments

Generate QR codes for classes

View attendance statistics for your classes

Manually add students if needed

For Students
Login with student credentials (face verification required)
\
## Registration workflow (two-step — admin whitelist + user register)

This project uses a two-step registration flow to keep the system secure and allow admins to control who can register:

1. Admin whitelists an email (pre-creates a user entry):
    - Endpoint: `POST /api/admin/users/whitelist`
    - Body: `{ "email": "user@example.com", "role": "student|faculty|admin" }`
    - Result: User record is created with `isWhitelisted: true` and an initialized `profile` object.

2. The user completes registration using the whitelisted email:
    - Endpoint: `POST /api/auth/register`
    - Body example for faculty:
       ```json
       {
          "email": "faculty@example.com",
          "password": "SecurePass@123",
          "role": "faculty",
          "profile": {
             "fullName": "Dr. Example",
             "employeeId": "EMP123456",
             "department": "Computer Science"
          }
       }
       ```
    - Validation: The server enforces role-specific profile fields (e.g., `employeeId` and `department` for faculty; `rollNumber` and `branch` for students).

Notes:
- Admin-only endpoints require a valid admin JWT in the `Authorization: Bearer <token>` header.
- The README's "Quick Start Commands" section shows how to run the server and client for manual testing.


Complete your profile information

Scan QR codes during classes (with face verification)

View your attendance records and statistics

API Documentation
Detailed API documentation is available in API.md.

Database Schema
The database schema and relationships are documented in ERD.md.

Configuration
Environment Variables
Server (.env)
env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017/smart-attendance
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d
REDIS_ENABLED=false
REDIS_URL=redis://localhost:6379
FACE_API_URL=https://your-face-api.com
FACE_API_KEY=your-face-api-key

MongoDB runs locally on `127.0.0.1:27017` in this workspace. If the service was stopped, start it with `launchctl kickstart -k gui/$(id -u)/com.mongodb.community` before running the server.
Client (.env)
env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_FACE_API_URL=http://localhost:5001/api
Deployment
Production Deployment
Build the frontend

bash
cd client
npm run build
Set production environment variables

env
NODE_ENV=production
CLIENT_URL=https://your-domain.com
MONGODB_URI=mongodb+srv://...
Deploy to your preferred platform

Heroku

AWS

DigitalOcean

Vercel (for frontend)

Docker Deployment (Optional)
Docker configuration files are provided for containerized deployment.

Contributing
Fork the repository

Create a feature branch (git checkout -b feature/amazing-feature)

Commit your changes (git commit -m 'Add some amazing feature')

Push to the branch (git push origin feature/amazing-feature)

Open a Pull Request

License
This project is licensed under the MIT License - see the LICENSE file for details.

Support
For support, please open an issue in the GitHub repository or contact the development team.

Acknowledgments
Material-UI for the component library

FaceAPI.js for face recognition capabilities

MongoDB for the database solution

The open-source community for various libraries and tools

Changelog
v1.0.0 (Initial Release)
Multi-role authentication system

QR code-based attendance with face verification

Comprehensive reporting and analytics

Responsive web interface

Note: This is a college project and should be used for educational purposes. For production use, additional security measures and testing are recommended.

text
