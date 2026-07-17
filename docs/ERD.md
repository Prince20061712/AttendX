erDiagram
    USERS {
        ObjectId _id PK
        String email UK "unique, required"
        String password "hashed, required"
        String role "enum: admin, faculty, student"
        String name "required"
        String phone
        Date dob
        String idNumber UK "unique, sparse"
        String rollNo "sparse"
        String branch
        Number year "min:1, max:4"
        Number semester "min:1, max:8"
        Boolean isActive "default: true"
        String faceData "encrypted"
        Date createdAt "default: Date.now"
    }

    DEPARTMENTS {
        ObjectId _id PK
        String name "required"
        String code UK "unique, required"
        Boolean isActive "default: true"
    }

    BRANCHES {
        ObjectId _id PK
        String name "required"
        String code UK "unique, required"
        ObjectId department FK "ref: Department, required"
        Number duration "default: 4"
        Boolean isActive "default: true"
    }

    SUBJECTS {
        ObjectId _id PK
        String name "required"
        String code UK "unique, required"
        ObjectId branch FK "ref: Branch, required"
        Number year "required, min:1, max:4"
        Number semester "required, min:1, max:8"
        Number credits "default: 3"
        String academicYear "required"
        Boolean isActive "default: true"
        Date createdAt "default: Date.now"
    }

    ATTENDANCE {
        ObjectId _id PK
        ObjectId student FK "ref: User, required"
        ObjectId subject FK "ref: Subject, required"
        ObjectId faculty FK "ref: User, required"
        Date date "required, default: Date.now"
        String time "required"
        String status "enum: present, absent, late"
        ObjectId qrCode FK "ref: QRCode"
        Object location "GeoJSON Point"
        Date createdAt "default: Date.now"
    }

    QRCODE {
        ObjectId _id PK
        ObjectId faculty FK "ref: User, required"
        ObjectId subject FK "ref: Subject, required"
        String code UK "unique, required"
        Date expiresAt "required"
        Object location "GeoJSON Point with radius"
        Boolean isActive "default: true"
        Date createdAt "default: Date.now"
    }

    TEACHINGASSIGNMENT {
        ObjectId _id PK
        ObjectId faculty FK "ref: User, required"
        ObjectId department FK "ref: Department, required"
        ObjectId branch FK "ref: Branch, required"
        ObjectId subject FK "ref: Subject, required"
        Number year "required"
        Number semester "required"
        String academicYear "required"
        String division
        String batch
        String room
        Boolean isActive "default: true"
        Date createdAt "default: Date.now"
    }

    %% Relationships
    USERS ||--o{ ATTENDANCE : "student creates"
    USERS ||--o{ ATTENDANCE : "faculty records"
    USERS ||--o{ QRCODE : "faculty generates"
    USERS ||--o{ TEACHINGASSIGNMENT : "faculty assigned to"

    DEPARTMENTS ||--o{ BRANCHES : "contains branches"
    DEPARTMENTS ||--o{ TEACHINGASSIGNMENT : "mapped to assignment"
    
    BRANCHES ||--o{ SUBJECTS : "contains subjects"
    BRANCHES ||--o{ TEACHINGASSIGNMENT : "mapped to assignment"
    
    SUBJECTS ||--o{ ATTENDANCE : "has attendance records"
    SUBJECTS ||--o{ QRCODE : "has QR codes"
    SUBJECTS ||--o{ TEACHINGASSIGNMENT : "mapped to assignment"

    QRCODE ||--o{ ATTENDANCE : "used for marking"

    %% Notes for clarity
    USERS }|--|| USERS : "Faculty-Student relationship via role"