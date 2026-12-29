Here is a concise system/flow summary and feature list for a full‑stack church app built with Next.js, Tailwind, shadcn/ui, Drizzle, Postgres, and Docker.

### Overview
The app serves two primary audiences: congregants (jemaat) and church servants/leaders (pelayan). It provides event discovery and registration, ministry scheduling, prayer requests, announcements, attendance, small groups, donations, and administrative dashboards.

### Architecture
- Next.js App Router for SSR/ISR pages, client components for interactive UI, and API routes for server logic.
- Tailwind CSS and shadcn/ui for consistent, accessible components and design tokens.
- Drizzle ORM with typed schemas and migrations; Postgres as the primary relational database.
- Dockerized services: web app, Postgres DB, migration/init container, and a lightweight worker for scheduled jobs and notifications.
- Optional reverse proxy for TLS and caching; environment-based configuration for stage/prod.

### Roles and Permissions
- Congregant: browse, register, submit prayer requests, receive announcements, manage profile.
- Servant/Volunteer: view assigned schedules, accept/decline shifts, check-in/out, access ministry resources.
- Leader: create events, manage teams, approve requests, view reports.
- Admin: full CRUD on content, roles, ministries, security and audit.

### Core User Flows
- Authentication and onboarding: email/password or provider, profile completion, role assignment by invitation or admin.
- Events: browse events, filter, register, receive reminders, QR/OTP check-in at venue.
- Ministries and scheduling: volunteers opt into ministries, leaders publish rosters, volunteers confirm availability.
- Prayer requests: submit public/private requests, mark answered, pastoral follow-up.
- Announcements and messaging: leader/admin posts, targeted by role/group, in-app and email notifications.
- Small groups: discover and join groups, weekly attendance, resources and discussion.
- Donations and pledges: record gifts and pledges, exportable reports for finance (payment integration can be added later).
- Attendance: QR check-in, manual override with permissions, aggregate metrics per event/ministry.

### Key Features for Congregants
- Event discovery with registration and calendar integration.
- Personal dashboard with upcoming events, group meetings, and tasks.
- Prayer request submission and tracking with privacy levels.
- Announcements feed with read/unread state and notifications.
- Attendance history and certificates for trainings or classes.

### Key Features for Servants/Leaders
- Scheduling dashboard with shift confirmations and swap requests.
- Roster planner with role-based slots, max capacity, and conflict detection.
- Check-in kiosk mode to scan QR codes and mark attendance.
- Content tools to publish announcements, devotionals, and service plans.
- Reports on attendance, volunteer participation, and event performance.

### Admin Capabilities
- User and role management with granular permissions.
- Ministry and small group taxonomy management.
- Data governance: export/import, audit logs, retention policies.
- System settings: branding, locales, time zone, notification templates.

### Data Model (high level)
- users, roles, user_roles for RBAC.
- profiles for extended user data.
- ministries, teams, team_members for service structure.
- events, event_registrations, event_attendance for gatherings.
- schedules, shifts, assignments for rosters.
- small_groups, group_members, group_meetings for community life.
- announcements, notifications for communications.
- prayer_requests, prayer_updates for pastoral care.
- donations, pledges, donation_receipts for giving.
- resources, bookings for room/equipment reservations.
- audit_logs for critical actions.

### API Surface (indicative)
- /api/auth: login, logout, session, invitations.
- /api/users and /api/roles: manage identities and permissions.
- /api/events, /api/registrations, /api/attendance: event lifecycle.
- /api/ministries, /api/schedules, /api/shifts: service planning.
- /api/groups, /api/meetings: small group features.
- /api/prayer: requests and updates.
- /api/announcements, /api/notifications: messaging.
- /api/donations, /api/reports: giving and analytics.

### Background Jobs and Notifications
- Event reminders and post-event follow-ups via email/push.
- Schedule reminders to volunteers and unfilled slot alerts.
- Daily digests for leaders, weekly reports for admins.
- Data maintenance: archival, cleanup, and export tasks.

### UI/UX Notes
- shadcn/ui primitives for forms, dialogs, toasts, data tables, command palette.
- Accessibility-first components, dark mode, and responsive design.
- Form validation with Zod on both client and server to mirror Drizzle schemas.

### Deployment and DevOps
- Docker Compose orchestrates web, db, migrations, and worker services with healthchecks.
- Drizzle migrations run on boot; seed scripts for baseline roles/ministries.
- Environment variables for database URL, auth secrets, mail provider, and base URL.
- Structured logging, request tracing, and error reporting hooks.

### Security and Compliance
- Session-based auth with secure cookies, CSRF protection on mutations.
- Input validation, output encoding, and rate limiting on sensitive endpoints.
- Optional Postgres row-level security for multi-ministry isolation.
- Audit logging for admin actions and financial data access.

### Localization and Time
- Default locale Indonesian with English fallback, content i18n ready.
- Time zone set to WITA (Asia/Makassar) for schedules, reminders, and reports.