# Changelog

## v2.0.0-alpha.1 — Core & Authentication
- Architecture frozen
- Folder migration complete
- Authentication stabilized
- 22 integration tests passing

## v2.0.0-alpha.2 — Admin Foundation (Sprint 2.1)
- Admin Login (pre-filled seeded credentials)
- Admin Dashboard Statistics loaded dynamically from MongoDB
- Admin Profile view & edit functionality connected to backend MDB persistence
- Completed integration tests passing for Admin Profile GET/PUT

## v2.0.0-alpha.3 — User Management (Sprint 2.2)
- Added read-only User Management view for admins.
- Implemented `/api/v1/admin/users` supporting full pagination, filters, sorting, and search.
- Implemented `/api/v1/admin/users/:userId` supporting user details view with query projections filtering out sensitive data.
- Built users table in frontend with loading spinner, empty state, error state, retry button, and sticky header.
- Added glassmorphic User Details Modal.
- 53 integration tests passing in total.
