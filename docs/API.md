# API.md (API Documentation)
```markdown
# Smart Attendance System - API Documentation

## Base URL
`http://localhost:5000/api`

## Authentication
All endpoints (except auth endpoints) require a valid JWT token in the Authorization header:
Authorization: Bearer <token>

text

## API Endpoints

### Authentication Endpoints

#### POST /auth/login
Authenticate user and get JWT token

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "role": "student"
}
Response:

json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "5f7b1b9b9c9d0e1f2g3h4i5j",
    "email": "user@example.com",
    "role": "student",
    "name": "John Doe"
  }
}
POST /auth/register
Register a new user (Admin only)

Request Body:

json
{
  "email": "newuser@example.com",
  "password": "password123",
  "role": "student",
  "name": "New User"
}
Admin Endpoints
GET /admin/dashboard/stats
Get dashboard statistics

Response:

json
{
  "success": true,
  "data": {
    "totalStudents": 150,
    "totalFaculty": 15,
    "totalSubjects": 45,
    "attendanceRate": 85
  }
}
POST /admin/subjects
Add a new subject

Request Body:

json
{
  "name": "Advanced Programming",
  "code": "CS401",
  "year": 4,
  "semester": 7,
  "branch": "Computer Science",
  "credits": 4
}
GET /admin/subjects
Get all subjects with optional filtering

Query Parameters:

year (optional)

semester (optional)

branch (optional)

POST /admin/users
Add a new user (student or faculty)

Request Body:

json
{
  "email": "newuser@college.edu",
  "role": "student"
}
GET /admin/attendance
Get attendance records with filtering

Query Parameters:

year (optional)

semester (optional)

branch (optional)

subject (optional)

studentEmail (optional)

startDate (optional)

endDate (optional)

### Academic Assignment Engine Endpoints (Sprint 2.5)

#### GET /v1/admin/assignments
List all teaching assignments with sorting, pagination, and filter parameters.

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Records per page (default: 10)
- `search`: Match faculty name/email or subject name/code
- `faculty`: Filter by Faculty User ID
- `department`: Filter by Department ID
- `branch`: Filter by Branch ID
- `semester`: Filter by Semester index (1-8)
- `academicYear`: Filter by Academic Session
- `status`: `active` or `inactive`

**Response:**
```json
{
  "success": true,
  "data": {
    "assignments": [
      {
        "id": "603d2e1c9b2f0a1b2c3d4e5f",
        "faculty": {
          "id": "5f7b1b9b9c9d0e1f2g3h4i5j",
          "name": "Dr. Jane Smith",
          "email": "professor@college.edu"
        },
        "department": { "id": "603d1e1c9b2f0a1b2c3d4e5a", "name": "CS Department" },
        "branch": { "id": "603d1e1c9b2f0a1b2c3d4e5b", "code": "CE" },
        "subject": { "id": "603d1e1c9b2f0a1b2c3d4e5c", "name": "Compiler Design", "code": "CECD402" },
        "year": 3,
        "semester": 6,
        "academicYear": "2025-2026",
        "room": "LHC-201",
        "division": "A",
        "batch": "B1",
        "isActive": true
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "pages": 1
    }
  }
}
```

#### POST /v1/admin/assignments
Create a new academic teaching assignment mapping.

**Request Body:**
```json
{
  "faculty": "5f7b1b9b9c9d0e1f2g3h4i5j",
  "department": "603d1e1c9b2f0a1b2c3d4e5a",
  "branch": "603d1e1c9b2f0a1b2c3d4e5b",
  "subject": "603d1e1c9b2f0a1b2c3d4e5c",
  "year": 3,
  "semester": 6,
  "academicYear": "2025-2026",
  "room": "LHC-201",
  "division": "A",
  "batch": "B1",
  "allowOutsideDepartment": false
}
```

#### GET /v1/admin/assignments/:id
Get detailed teaching assignment mapping configuration by ID.

#### PUT /v1/admin/assignments/:id
Update teaching assignment properties.

#### PATCH /v1/admin/assignments/:id/deactivate
Soft-deactivate a teaching assignment.

#### PATCH /v1/admin/assignments/:id/reactivate
Reactivate a teaching assignment after validating dependencies.

Faculty Endpoints
GET /faculty/dashboard
Get faculty dashboard statistics

Response:

json
{
  "success": true,
  "data": {
    "totalLectures": 120,
    "todayLectures": 3,
    "averageAttendance": 78
  }
}
GET /faculty/profile
Get faculty profile

Response:

json
{
  "success": true,
  "data": {
    "_id": "5f7b1b9b9c9d0e1f2g3h4i5j",
    "email": "professor@college.edu",
    "role": "faculty",
    "name": "Dr. Jane Smith",
    "phone": "+1234567890",
    "idNumber": "FAC12345",
    "branch": "Computer Science",
    "subjects": ["5f7b1b9b9c9d0e1f2g3h4i5k", "5f7b1b9b9c9d0e1f2g3h4i5l"]
  }
}
PUT /faculty/profile
Update faculty profile

Request Body:

json
{
  "name": "Dr. Jane Smith",
  "phone": "+1234567890",
  "idNumber": "FAC12345",
  "branch": "Computer Science",
  "subjects": ["5f7b1b9b9c9d0e1f2g3h4i5k", "5f7b1b9b9c9d0e1f2g3h4i5l"]
}
GET /faculty/subjects
Get subjects assigned to faculty

Response:

json
{
  "success": true,
  "data": [
    {
      "_id": "5f7b1b9b9c9d0e1f2g3h4i5k",
      "name": "Data Structures",
      "code": "CS201",
      "year": 2,
      "semester": 3,
      "branch": "Computer Science"
    }
  ]
}
POST /faculty/generate-qr
Generate QR code for attendance

Request Body:

json
{
  "subject": "5f7b1b9b9c9d0e1f2g3h4i5k",
  "duration": 15
}
Response:

json
{
  "success": true,
  "message": "QR code generated successfully",
  "data": {
    "qrId": "5f7b1b9b9c9d0e1f2g3h4i5m",
    "facultyId": "5f7b1b9b9c9d0e1f2g3h4i5j",
    "subjectId": "5f7b1b9b9c9d0e1f2g3h4i5k",
    "code": "a1b2c3d4e5f6g7h8i9j0",
    "expiresAt": "2023-10-15T10:30:00.000Z",
    "duration": 15
  }
}
POST /faculty/students
Manually add student attendance

Request Body:

json
{
  "email": "student@college.edu"
}
Student Endpoints
GET /student/dashboard
Get student dashboard statistics

Response:

json
{
  "success": true,
  "data": {
    "overall": 85,
    "bySubject": [
      {
        "subjectId": "5f7b1b9b9c9d0e1f2g3h4i5k",
        "name": "Data Structures",
        "code": "CS201",
        "present": 12,
        "total": 15,
        "percentage": 80
      }
    ]
  }
}
GET /student/profile
Get student profile

Response:

json
{
  "success": true,
  "data": {
    "_id": "5f7b1b9b9c9d0e1f2g3h4i5n",
    "email": "student@college.edu",
    "role": "student",
    "name": "John Doe",
    "phone": "+1987654321",
    "rollNo": "STU12345",
    "dob": "2000-01-01T00:00:00.000Z",
    "branch": "Computer Science",
    "year": 2,
    "semester": 3
  }
}
PUT /student/profile
Update student profile

Request Body:

json
{
  "name": "John Doe",
  "phone": "+1987654321",
  "rollNo": "STU12345",
  "dob": "2000-01-01",
  "branch": "Computer Science",
  "year": 2,
  "semester": 3
}
POST /student/scan-qr
Scan QR code for attendance (with face verification)

Request Body:

json
{
  "qrData": "{\"qrId\":\"5f7b1b9b9c9d0e1f2g3h4i5m\",\"facultyId\":\"5f7b1b9b9c9d0e1f2g3h4i5j\",\"subjectId\":\"5f7b1b9b9c9d0e1f2g3h4i5k\"}",
  "faceImage": "base64-encoded-image-data",
  "location": [77.5946, 12.9716]
}
GET /student/attendance
Get student attendance records

Query Parameters:

subject (optional)

startDate (optional)

endDate (optional)

Attendance Endpoints (Shared)
GET /attendance/summary
Get attendance summary for a subject

Query Parameters:

subjectId (optional)

year (optional)

semester (optional)

branch (optional)

GET /attendance/export
Export attendance data

Query Parameters:

format (optional, default: 'csv') - 'csv' or 'json'

subjectId (optional)

startDate (optional)

endDate (optional)

GET /attendance/calendar
Get attendance calendar for a student

Query Parameters:

studentId (optional)

month (required) - 1-12

year (required) - e.g., 2023

Error Responses
All endpoints return errors in the following format:

json
{
  "success": false,
  "message": "Error description"
}
Common HTTP status codes:

200 - Success

201 - Created

400 - Bad Request (validation errors)

401 - Unauthorized (invalid token)

403 - Forbidden (insufficient permissions)

404 - Not Found

500 - Internal Server Error

Rate Limiting
API is rate limited to 100 requests per 15 minutes per IP address.

Pagination
For endpoints that return large datasets, pagination parameters can be added:

page - Page number (default: 1)

limit - Items per page (default: 10)

Pagination response format:

json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10
  }
}