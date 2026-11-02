# AttendX — End-to-End System Architecture Specification

> **Document Version:** 2.0.0  
> **Target Platform:** AttendX Anti-Proxy Smart Attendance Platform  
> **Architecture Pattern:** Multi-Tiered Modular Monolith (Transitioning to Microservices / Distributed Workers)  
> **Core Anti-Proxy Pillars:** Cryptographically Signed Dynamic QR Codes + Dual-Phase Biometrics + Geofencing Distance Enforcement

---

## 1. Executive Summary & Architectural Vision

**AttendX** is an enterprise-grade academic attendance management system engineered to eliminate student attendance fraud ("proxy attendance") in higher education institutions. Traditional attendance mechanisms (paper sign-in sheets, static QR codes, or single-factor biometric terminals) suffer from vulnerabilities such as credential delegation, image/photo screenshot sharing, GPS spoofing, and throughput bottlenecks.

AttendX resolves these vulnerabilities through a **Triad Anti-Proxy Verification Engine**:
1. **Dynamic Cryptographic QR Rotation:** Time-bound, non-reusable JSON Web Tokens signed with rotating challenge IDs that prevent screenshot forwarding.
2. **High-Precision Geofencing:** Mathematical distance calculation using the Haversine formula on spherical coordinates to ensure physical co-presence with faculty within classroom perimeters (typically $\le 50\text{m}$).
3. **Dual-Phase Biometric Facial Recognition:** Frontend capture coupled with backend vector matching (128-dimensional facial embedding vectors compared against Euclidean / Cosine similarity metrics).

---

## 2. High-Level Tiered System Architecture

The following diagram illustrates the multi-tier architectural flow from client devices down to the persistence and caching layers:

```mermaid
flowchart TD
    subgraph ClientTier["1. Client Presentation Tier"]
        AdminUI["Admin Portal\n(Tailwind CSS / SPA Prototype)"]
        FacultyUI["Faculty Console\n(Session Control & Live Monitor)"]
        StudentUI["Student Portal\n(Webcam, Geolocation & QR Scanner)"]
    end

    subgraph IngressTier["2. Ingress & Security Middleware Tier"]
        Proxy["Reverse Proxy / Web Server\n(http-server / Nginx on Port 3000)"]
        CORS["CORS Handler & HPP Filter"]
        Helmet["Helmet Security Headers"]
        RateLimiter["Rate Limiting\n(General & Strict Auth Limiters)"]
        Sanitize["Mongo Sanitize\n(NoSQL Injection Defense)"]
    end

    subgraph ServiceTier["3. Application & Domain Services Tier (Port 5001)"]
        AuthService["Auth & RBAC Service\n(JWT, Whitelist, Lockout)"]
        AcademicService["Academic Hierarchy Service\n(Dept, Branch, Subject)"]
        AssignmentService["Teaching Assignment Engine\n(Faculty-Subject Mapping)"]
        EnrollmentService["Student Enrollment Engine\n(Eligibility & Roster)"]
        
        subgraph AntiProxyCore["Anti-Proxy Verification Core"]
            QREngine["Dynamic QR & Lazy Rotation Engine\n(JWT Challenges)"]
            GeoEngine["Geofencing Engine\n(Haversine Metric)"]
            FaceEngine["Biometric Face-API Engine\n(128-d Vector Distance)"]
            ValidationEngine["Central Attendance Validation Engine"]
        end

        AttendanceRecordService["Attendance Recording Engine\n(Idempotent Write Handler)"]
        MonitoringService["Live Session Monitoring Engine\n(Aggregation Pipelines)"]
        FinalizationService["Session Finalization Engine\n(State Lock & Final Stats)"]
        AuditService["Audit Trail & Logging Engine"]
    end

    subgraph PersistenceTier["4. Persistence & Caching Tier"]
        MongoDB[("Primary Datastore\nMongoDB 7.0\n(Mongoose ODM)")]
        RedisCache[("Cache & Blacklist Store\nRedis Key-Value\n(Sessions & Rate Limits)")]
        FileStorage[("Media & Face Vectors\nEncrypted Document Storage")]
    end

    %% Wiring
    ClientTier -->|HTTPS / REST API| IngressTier
    IngressTier --> ServiceTier
    ServiceTier --> MongoDB
    ServiceTier --> RedisCache
    ServiceTier --> FileStorage
```

---

## 3. Subsystem Breakdown & Domain Engines

### 3.1. Authentication & Role-Based Access Control (RBAC) Subsystem
AttendX operates a strict 3-role hierarchy: **System Administrator**, **Faculty**, and **Student**.

* **Whitelist-Gated Enrollment:** Users cannot arbitrary register without their institutional email existing in the pre-approved whitelist created by Administrators.
* **Brute-Force & Lockout Defense:** Automatically locks an account for 15 to 30 minutes after 5 consecutive failed login attempts (`accountLockedUntil`).
* **Stateless JWT Tokens:** Authentication utilizes short-lived Access Tokens (24h default) and long-lived Refresh Tokens (7d default), paired with password encryption via `bcrypt` (12 salt rounds).

### 3.2. Academic Structure & Relational Integrity Engine
The academic core enforces strict organizational modeling:
* `Department` $\rightarrow$ owns multiple `Branch` records.
* `Branch` $\rightarrow$ defines the curriculum `Subject` catalog categorized by `semester`, `year`, and `credits`.
* `TeachingAssignment` $\rightarrow$ maps a `Faculty` member to a specific `Subject`, `Branch`, `Semester`, `AcademicYear`, `Division`, and `Batch`.
* `StudentEnrollment` $\rightarrow$ links a `Student` to their active academic status, preventing out-of-branch or cross-semester attendance contamination.

```mermaid
graph LR
    Dept["Department"] --> Branch["Branch"]
    Branch --> Subj["Subject"]
    Faculty["Faculty User"] --> TeachAssign["Teaching Assignment"]
    Subj --> TeachAssign
    Branch --> TeachAssign
    
    Student["Student User"] --> Enrollment["Student Enrollment"]
    Branch --> Enrollment
    
    TeachAssign -.->|"Eligibility Match"| AttendanceVal["Attendance Validation Engine"]
    Enrollment -.->|"Eligibility Match"| AttendanceVal
```

---

## 4. The Anti-Proxy Verification Triad

```mermaid
flowchart TD
    ScanEvent["Student Scans QR Code"] --> Step1{"1. Dynamic QR Check"}
    
    Step1 -->|Signature Valid & Not Expired| Step2{"2. Geofence Distance Check"}
    Step1 -->|Invalid Signature / Stale Challenge| RejectQR["Reject: STALE_QR / QR_EXPIRED"]
    
    Step2 -->|Distance <= Session Radius (e.g. 50m)| Step3{"3. Biometric Face Check"}
    Step2 -->|Distance > Session Radius| RejectGeo["Reject: LOCATION_OUT_OF_BOUNDS"]
    
    Step3 -->|Vector Euclidean Dist <= 0.7| Step4{"4. Enrollment & Duplicate Check"}
    Step3 -->|Mismatch / Spoofing Detected| RejectFace["Reject: FACE_VERIFICATION_FAILED"]
    
    Step4 -->|Active Enrollment & No Existing Record| MarkAttendance["Write Attendance Record\n(Status: PRESENT, Source: QR)"]
    Step4 -->|Already Marked| RejectDup["Reject: DUPLICATE_ATTENDANCE"]
```

### Component 1: Secure Dynamic QR Engine with Lazy Rotation
* **Challenge Issuance:** When a session is active, the system generates rotating challenges. Each challenge contains a cryptographically unique 16-byte hex challenge ID (`challengeId`), the parent `sessionId`, `issuedAt`, and `expiresAt`.
* **Token Structure:**
  $$\text{Payload} = \{\text{sessionId}, \text{challengeId}, \text{issuedAt}, \text{expiresAt}, \text{type: 'attendance\_qr'}\}$$
  This payload is signed using institutional secret keys.
* **Lazy Rotation Mechanism:** Rather than running hundreds of active cron tickers on the server for each open classroom, the backend validates the token freshness dynamically upon request:
  - If $\text{expiresAt} \le \text{CurrentTime}$, the backend generates and stores the next `QRChallenge` on-the-fly and invalidates prior tokens.
  - Screenshots shared via chat groups expire within 10–15 seconds and are rejected with `STALE_QR` or `QR_EXPIRED`.

### Component 2: Geofencing Engine (Haversine Formula)
The student's client device submits its coordinates $(lat_s, lon_s)$ from the HTML5 Geolocation API, compared against the faculty's classroom anchor coordinates $(lat_f, lon_f)$:

$$\Delta lat = \text{rad}(lat_s - lat_f), \quad \Delta lon = \text{rad}(lon_s - lon_f)$$
$$a = \sin^2\left(\frac{\Delta lat}{2}\right) + \cos(\text{rad}(lat_f)) \cdot \cos(\text{rad}(lat_s)) \cdot \sin^2\left(\frac{\Delta lon}{2}\right)$$
$$c = 2 \cdot \arctan2(\sqrt{a}, \sqrt{1-a}), \quad \text{Distance} = R \cdot c \quad (\text{where } R = 6,371,000\text{ meters})$$

If $\text{Distance} > \text{allowedRadius}$ (default 50 meters), the verification is immediately aborted.

### Component 3: Facial Biometrics Engine
* **Model Pipeline:** TensorFlow.js and `@vladmandic/face-api` extract a 128-dimensional floating point descriptor vector from the candidate face.
* **Similarity Computation:** The scanned vector is evaluated against the student's registered face template stored in the database:
  $$\text{Euclidean Distance} = \sqrt{\sum_{i=1}^{128} (v_{\text{scanned}, i} - v_{\text{registered}, i})^2}$$
* **Threshold Criteria:** Strict match threshold $\le 0.70$. Distances greater than 0.70 trigger rejection; multiple continuous failures flag the student profile for administrative review.

---

## 5. Attendance Session Lifecycle State Machine

An attendance session progresses through three deterministic states:

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : Faculty Starts Session\n(/sessions/start)
    
    state ACTIVE {
        [*] --> RotatingQR : Generate Initial Challenge
        RotatingQR --> RotatingQR : Lazy Rotate every 10-15s
        RotatingQR --> RecordAttendance : Student Verifies
        RecordAttendance --> LiveMonitoring : Stream Aggregate Stats
    }

    ACTIVE --> ENDED : Faculty Ends Session\n(/sessions/:id/end)
    
    state ENDED {
        [*] --> ManualOverride : Faculty Adjusts Exceptions
        ManualOverride --> AuditLog : Log Adjustments
    }

    ENDED --> FINALIZED : Finalize Session\n(/sessions/:id/finalize)
    
    state FINALIZED {
        [*] --> LockedRecords : Freeze Attendance Table
        LockedRecords --> ComputeAnalytics : Calculate % & Defaulters
    }

    FINALIZED --> [*]
```

1. **`ACTIVE`:**
   - Faculty initializes session linked to their `TeachingAssignment`.
   - Dynamic QR challenges are generated and rotated.
   - Real-time monitoring metrics (`expected`, `present`, `absent`, `percentage`) update on the faculty live dashboard.
2. **`ENDED`:**
   - QR code generation terminates.
   - Attendance scanner rejects incoming scans with `SESSION_ENDED`.
   - Faculty can review present/absent rosters and apply manual overrides if students experienced technical difficulties.
3. **`FINALIZED`:**
   - Session data is permanently locked. No further modifications can be made without system administrator approval.
   - Final statistics are committed to `AttendanceSession.finalStatistics`.
   - System audit trail records the finalization event.

---

## 6. Complete Data Architecture & Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USER ||--o{ TEACHING_ASSIGNMENT : "faculty assigned to"
    USER ||--o{ STUDENT_ENROLLMENT : "student enrolled in"
    USER ||--o{ ATTENDANCE_SESSION : "faculty conducts"
    USER ||--o{ ATTENDANCE : "student marked in"
    USER ||--o{ AUDIT_LOG : "triggers / targeted in"

    DEPARTMENT ||--o{ BRANCH : "contains"
    DEPARTMENT ||--o{ TEACHING_ASSIGNMENT : "scoped by"
    DEPARTMENT ||--o{ STUDENT_ENROLLMENT : "enrolled in"

    BRANCH ||--o{ SUBJECT : "offers"
    BRANCH ||--o{ TEACHING_ASSIGNMENT : "assigned for"
    BRANCH ||--o{ STUDENT_ENROLLMENT : "enrolled in"

    SUBJECT ||--o{ TEACHING_ASSIGNMENT : "assigned as"
    SUBJECT ||--o{ ATTENDANCE_SESSION : "conducted for"

    TEACHING_ASSIGNMENT ||--o{ ATTENDANCE_SESSION : "originates"
    
    ATTENDANCE_SESSION ||--o{ QR_CHALLENGE : "generates rotating"
    ATTENDANCE_SESSION ||--o{ ATTENDANCE : "aggregates"

    USER {
        ObjectId _id PK
        String email UK
        String password
        String role "admin | faculty | student"
        Boolean isSystemAdmin
        Boolean isWhitelisted
        Boolean isActive
        Object profile "name, rollNo, employeeId, phone"
        Object faceData "descriptor vector, isRegistered"
        Date accountLockedUntil
    }

    DEPARTMENT {
        ObjectId _id PK
        String name
        String code UK
        Boolean isActive
    }

    BRANCH {
        ObjectId _id PK
        String name
        String code UK
        ObjectId department FK
        Number durationYears
    }

    SUBJECT {
        ObjectId _id PK
        String name
        String code UK
        ObjectId branch FK
        Number semester
        Number year
        Number credits
    }

    TEACHING_ASSIGNMENT {
        ObjectId _id PK
        ObjectId faculty FK
        ObjectId department FK
        ObjectId branch FK
        ObjectId subject FK
        Number semester
        String academicYear
        String division
        String batch
        Boolean isActive
    }

    STUDENT_ENROLLMENT {
        ObjectId _id PK
        ObjectId student FK
        ObjectId department FK
        ObjectId branch FK
        Number semester
        String academicYear
        String division
        String batch
        String status "ACTIVE | INACTIVE"
    }

    ATTENDANCE_SESSION {
        ObjectId _id PK
        ObjectId faculty FK
        ObjectId teachingAssignment FK
        ObjectId subject FK
        ObjectId branch FK
        Number semester
        String academicYear
        String status "ACTIVE | ENDED | FINALIZED"
        Date startedAt
        Date endedAt
        Object finalStatistics "expected, present, absent, %"
    }

    QR_CHALLENGE {
        ObjectId _id PK
        ObjectId session FK
        String challengeId UK
        Date issuedAt
        Date expiresAt
    }

    ATTENDANCE {
        ObjectId _id PK
        ObjectId attendanceSession FK
        ObjectId student FK
        ObjectId teachingAssignment FK
        ObjectId subject FK
        String status "PRESENT | ABSENT | LATE"
        String source "QR | MANUAL | BIOMETRIC"
        Object verificationMethod "qr, face, gps"
        Date markedAt
    }

    AUDIT_LOG {
        ObjectId _id PK
        String action
        ObjectId performedBy FK
        ObjectId targetUser FK
        String reason
        Object metadata
        Date createdAt
    }
```

---

## 7. End-to-End Sequence Workflows

### 7.1. Live Attendance Session & Rotating QR Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Faculty as Faculty Member
    participant FE as Faculty Frontend
    participant Server as Express API (/api/v1)
    participant QRService as QRRotationService
    participant DB as MongoDB

    Faculty->>FE: Click "Start Attendance Session" (Subject X)
    FE->>Server: POST /faculty/attendance/sessions/start {assignmentId}
    Server->>DB: Check TeachingAssignment & Create AttendanceSession (status: 'ACTIVE')
    Server->>QRService: rotateQR(sessionId)
    QRService->>DB: Store QRChallenge {challengeId, issuedAt, expiresAt}
    QRService-->>Server: Signed JWT {sessionId, challengeId, exp: 10s}
    Server-->>FE: Return session details + Initial QR Token
    FE->>Faculty: Display Live Dynamic QR & Countdown Clock

    loop Every 10 Seconds (QR Refresh Cycle)
        FE->>Server: GET /faculty/attendance/sessions/:id/qr
        Server->>QRService: getCurrentQR(sessionId)
        alt Current Token Expired?
            QRService->>DB: Insert New QRChallenge
            QRService-->>Server: New Signed JWT
        else Token Still Valid?
            QRService-->>Server: Existing Valid Signed JWT
        end
        Server-->>FE: Return fresh QR Token
        FE->>Faculty: Re-render dynamic QR code canvas
    end
```

### 7.2. Student QR Scan, Anti-Proxy Verification & Attendance Writing

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Device
    participant SFE as Student Portal
    participant API as Express API (/api/v1)
    participant VService as AttendanceValidationService
    participant DB as MongoDB

    Student->>SFE: Scan QR code displayed on classroom projector
    SFE->>SFE: Read HTML5 Geolocation coordinates (lat, lon)
    SFE->>SFE: Capture webcam frame & extract 128-d face descriptor
    SFE->>API: POST /student/attendance/verify-qr {token, location, faceDescriptor}
    
    API->>API: 1. Validate JWT signature & token type ('attendance_qr')
    API->>DB: 2. Query QRChallenge (Verify freshness & non-stale challenge)
    API->>DB: 3. Fetch AttendanceSession (Ensure status == 'ACTIVE')
    
    API->>API: 4. Check Haversine distance(studentLocation, facultyLocation) <= 50m
    API->>API: 5. Compare faceDescriptor with User.faceData (Distance <= 0.70)
    
    API->>VService: 6. validateAttendance(studentId, sessionId)
    VService->>DB: Check Student active enrollment matches Subject & Branch
    VService->>DB: Check if Attendance record already exists for (student, session)
    
    alt Verification Succeeded
        API->>DB: INSERT Attendance {student, session, status: 'PRESENT', source: 'QR'}
        API->>DB: INSERT AuditLog {action: 'attendance_marked'}
        API-->>SFE: 200 OK: Attendance Recorded Successfully
        SFE->>Student: Display Green Confirmation Badge
    else Verification Failed (Duplicate / Out of Range / Stale QR)
        API->>DB: INSERT AuditLog {action: 'attendance_fraud_attempt'}
        API-->>SFE: 400 Bad Request with Specific Error Code
        SFE->>Student: Display Error Notification with failure reason
    end
```

---

## 8. Deployment & Infrastructure Architecture

AttendX supports both local containerized development and enterprise cloud deployments:

```mermaid
flowchart TD
    subgraph ClientDevices["Client Devices"]
        Desktop["Faculty / Admin Desktop Browser"]
        Mobile["Student Mobile Browser (Webcam + GPS)"]
    end

    subgraph DockerHost["Docker Container Orchestration (Host)"]
        subgraph IngressGateway["Ingress Layer"]
            NginxProxy["Nginx / Reverse Proxy\n(Port 80/443 -> 3000 & 5001)"]
        end

        subgraph AppContainers["Application Containers"]
            UIContainer["Frontend Static Container\n(Node http-server / Vite SPA)"]
            APIContainer["Backend API Container\n(Node.js 18+ Express Micro-cluster)"]
        end

        subgraph DataContainers["Data & Storage Containers"]
            MongoContainer[("MongoDB 7.0 Replica / Shard\n(Port 27017, Volume: mongo_data)")]
            RedisContainer[("Redis In-Memory Store\n(Port 6379, Session Blacklist)")]
        end
    end

    ClientDevices -->|HTTPS| NginxProxy
    NginxProxy -->|Route / | UIContainer
    NginxProxy -->|Route /api/*| APIContainer
    APIContainer --> MongoContainer
    APIContainer --> RedisContainer
```

### Local Development vs Production Topologies

| Dimension | Local Development Environment | Production Cloud Environment |
| :--- | :--- | :--- |
| **Frontend Host** | `http-server` on `http://localhost:3000` with reverse proxy | Nginx / Cloud CDN (AWS CloudFront / Cloudflare) |
| **Backend Host** | Nodemon on `http://localhost:5001` | PM2 cluster or Kubernetes pods running Node.js 18+ |
| **Database** | Local MongoDB / `mongodb-memory-server` fallback | MongoDB Atlas replica set with automated point-in-time backups |
| **Cache & Queue** | Optional local Redis (fallback to in-memory) | Managed Redis cluster (ElastiCache / Redis Enterprise) |
| **Biometric Worker** | In-process `@vladmandic/face-api` (CPU bindings) | GPU-accelerated microservice or Redis-backed task queue |
| **SSL / TLS** | Local plain HTTP | Let's Encrypt / Institutional Wildcard SSL with strict HSTS |

---

## 9. Security Posture & Threat Modeling Matrix

| Threat Vector | Attack Scenario | AttendX Countermeasure & Mitigation |
| :--- | :--- | :--- |
| **QR Screenshot Forwarding** | Student in dorm scans a photo forwarded by a friend inside the classroom. | **Dynamic Rotating Challenges (10s TTL):** QR tokens expire before transmission. Even if forwarded instantly, **Geofencing** and **Biometric Face Scan** reject out-of-classroom attempts. |
| **GPS Spoofing** | Student uses mock location apps on Android or modified browser geolocation. | **Dual-Factor Biometrics:** Location is necessary but not sufficient. Candidate must provide a matching live facial descriptor. Device integrity headers can flag mock providers. |
| **Face Image / Print Spoofing** | Student holds up a photo or tablet displaying the absent student's face. | **Liveness Detection & Descriptors:** Frontend/backend detects movement, eye blinks, and depth cues; 128-d descriptor comparison requires high fidelity matching against registered models. |
| **Concurrent Double-Marking** | Multiple simultaneous network requests submitted using the same token. | **MongoDB Compound Unique Indexes:** Index `(attendanceSession, student)` strictly prevents duplicate attendance records at the datastore level with transaction rollback. |
| **Replay Attacks** | Capturing and resubmitting valid HTTP request bodies. | **Single-Use Challenge Tokens:** Once a `challengeId` is processed or rotated past its expiration timestamp, it is permanently discarded. |
| **NoSQL / Parameter Injection** | Malicious injection payloads inside JSON requests (e.g., `{"$gt": ""}`). | **`express-mongo-sanitize` + `hpp`:** Strips leading dollar signs and brackets from query and body inputs before reaching controllers. |

---

## 10. Summary & Future Extensibility Roadmap

The AttendX architecture achieves a robust balance between **academic hierarchy governance**, **high-speed classroom throughput**, and **strict cryptographic anti-proxy verification**.

### Upcoming Architectural Evolutions:
1. **Frontend Migration:** Transition from prototype static templates to a reactive SPA (**React 18 + Vite + Tailwind CSS**).
2. **Asynchronous Biometric Queue:** Move heavy facial embedding calculations from the HTTP event loop to background worker processes via **BullMQ / Redis streams**.
3. **Hardware Biometric Terminal Integration:** Bridge IoT edge devices (Raspberry Pi / Jetson Nano) directly to the `AttendanceSession` socket endpoints for physical classroom doors.

