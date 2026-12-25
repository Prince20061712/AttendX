# Facial Biometric Data and Privacy

## Data collected

AttendX is designed to avoid uploading raw camera frames. Face recognition models run in the browser, and the backend stores only a 128-number facial descriptor after explicit student consent.

The system also records face registration status and registration timestamps. It does not intentionally store raw facial images.

## Consent

Face enrollment must display a consent statement and require the student to accept it before enrollment starts. Consent is time-stamped in the student record and can be withdrawn by deleting the face enrollment.

Deployment administrators must perform their own legal, institutional, and accessibility review. Consent should be freely given and should not be presented as the only available attendance method unless that is institutionally and legally permitted.

## Enrollment and verification

- Camera access is requested only for face capture.
- Camera frames remain local to the browser.
- Five descriptors are averaged after a blink-liveness challenge.
- The descriptor is transmitted to the authenticated backend.
- Verification compares a current descriptor with the stored descriptor.

Blink liveness and Euclidean matching reduce some spoofing risks but do not provide a guarantee of identity or liveness.

## Retention and deletion

The descriptor remains enrolled until:

- the student deletes face enrollment from **Student profile & devices**;
- an authorized administrator deletes or resets the user account under institutional policy;
- the institution applies an approved retention/deletion schedule.

Deletion removes both descriptor fields, face-registration flags, and related registration metadata. Historical attendance records are separate records and are not altered by biometric deletion.

Deployments should define a retention period appropriate to institutional policy and applicable law, including a process for account closure.

## Security limitations

- Facial matching can produce false matches or false rejections.
- Blink checks can be affected by accessibility conditions and camera quality.
- Descriptors are sensitive identity-related data even though they are not photographs.
- Database access, backups, logs, exports, and infrastructure must be protected.
- QR, GPS, and device checks can also be spoofed or misconfigured.
- The system must not be presented as definitive proof of presence.

## Required deployment controls

Administrators should:

- encrypt MongoDB and backups;
- restrict database and descriptor access by role;
- keep TLS enabled at public endpoints;
- use strong secrets and rotate them when compromised;
- retain only approved synthetic data in repositories and test suites;
- maintain an incident-response and data-deletion procedure;
- obtain legal/institutional privacy review before production use.

Never publish real student facial images or real student descriptors.
