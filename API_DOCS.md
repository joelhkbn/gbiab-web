# API Documentation

Dokumentasi API untuk aplikasi gereja berbasis Next.js dengan fitur lengkap.

## Authentication

Semua endpoint yang memerlukan autentikasi harus menyertakan header `Authorization` dengan token Bearer yang didapat dari proses login.

```
Authorization: Bearer <token>
```

## API Endpoints

### Authentication
- `POST /api/auth/sign-in` - Login user
- `POST /api/auth/sign-up` - Register user baru
- `POST /api/auth/sign-out` - Logout user
- `GET /api/auth/session` - Mendapatkan session user saat ini

### Users
- `GET /api/users` - Mendapatkan daftar users (admin only)
- `POST /api/users` - Membuat user baru (admin only)
- `GET /api/users/[id]` - Mendapatkan detail user
- `PUT /api/users/[id]` - Memperbarui user (admin only)
- `DELETE /api/users/[id]` - Menghapus user (admin only)

### User Profile
- `GET /api/users/[userId]/profile` - Mendapatkan profile user
- `POST /api/users/[userId]/profile` - Membuat profile user
- `PUT /api/users/[userId]/profile` - Memperbarui profile user
- `DELETE /api/users/[userId]/profile` - Menghapus profile user

### User Roles
- `GET /api/users/[userId]/roles` - Mendapatkan roles user
- `POST /api/users/[userId]/roles` - Menambahkan role ke user (admin only)
- `DELETE /api/users/[userId]/roles/[roleId]` - Menghapus role dari user (admin only)

### Roles
- `GET /api/roles` - Mendapatkan daftar roles (admin only)
- `POST /api/roles` - Membuat role baru (admin only)
- `GET /api/roles/[id]` - Mendapatkan detail role (admin only)
- `PUT /api/roles/[id]` - Memperbarui role (admin only)
- `DELETE /api/roles/[id]` - Menghapus role (admin only)

### Events
- `GET /api/events` - Mendapatkan daftar events
- `POST /api/events` - Membuat event baru (servant/admin only)
- `GET /api/events/[id]` - Mendapatkan detail event
- `PUT /api/events/[id]` - Memperbarui event (servant/admin only)
- `DELETE /api/events/[id]` - Menghapus event (servant/admin only)

### Event Registrations
- `GET /api/registrations` - Mendapatkan daftar registrations
- `POST /api/registrations` - Membuat registration baru
- `GET /api/registrations/[id]` - Mendapatkan detail registration
- `PUT /api/registrations/[id]` - Memperbarui registration
- `DELETE /api/registrations/[id]` - Menghapus registration

### Event Attendance
- `GET /api/attendance` - Mendapatkan daftar attendance
- `POST /api/attendance` - Membuat attendance baru (check-in) (servant/admin only)
- `GET /api/attendance/[id]` - Mendapatkan detail attendance
- `PUT /api/attendance/[id]` - Memperbarui attendance (check-out) (servant/admin only)
- `DELETE /api/attendance/[id]` - Menghapus attendance (servant/admin only)

### Attendance Actions
- `POST /api/attendance/checkin` - Check-in user ke event (servant/admin only)
- `PUT /api/attendance/checkout` - Check-out user dari event (servant/admin only)

### Prayer Requests
- `GET /api/prayer` - Mendapatkan daftar prayer requests
- `POST /api/prayer` - Membuat prayer request baru
- `GET /api/prayer/[id]` - Mendapatkan detail prayer request
- `PUT /api/prayer/[id]` - Memperbarui prayer request
- `DELETE /api/prayer/[id]` - Menghapus prayer request

### Prayer Updates
- `GET /api/prayer/[prayerId]/updates` - Mendapatkan daftar prayer updates
- `POST /api/prayer/[prayerId]/updates` - Membuat prayer update baru
- `GET /api/prayer/[prayerId]/updates/[id]` - Mendapatkan detail prayer update
- `PUT /api/prayer/[prayerId]/updates/[id]` - Memperbarui prayer update
- `DELETE /api/prayer/[prayerId]/updates/[id]` - Menghapus prayer update

### Announcements
- `GET /api/announcements` - Mendapatkan daftar announcements
- `POST /api/announcements` - Membuat announcement baru (admin only)
- `GET /api/announcements/[id]` - Mendapatkan detail announcement
- `PUT /api/announcements/[id]` - Memperbarui announcement (admin only)
- `DELETE /api/announcements/[id]` - Menghapus announcement (admin only)

### Notifications
- `GET /api/notifications` - Mendapatkan daftar notifications
- `POST /api/notifications` - Membuat notification baru (admin only)
- `GET /api/notifications/[id]` - Mendapatkan detail notification
- `PUT /api/notifications/[id]` - Memperbarui notification
- `DELETE /api/notifications/[id]` - Menghapus notification

### Notification Actions
- `PUT /api/notifications/[id]/read` - Tandai notification sebagai sudah dibaca
- `PUT /api/notifications/read` - Tandai semua notification sebagai sudah dibaca

### Small Groups
- `GET /api/groups` - Mendapatkan daftar small groups
- `POST /api/groups` - Membuat small group baru
- `GET /api/groups/[id]` - Mendapatkan detail small group
- `PUT /api/groups/[id]` - Memperbarui small group
- `DELETE /api/groups/[id]` - Menghapus small group (admin only)

### Group Members
- `GET /api/groups/[groupId]/members` - Mendapatkan daftar group members
- `POST /api/groups/[groupId]/members` - Menambahkan member ke group
- `GET /api/groups/[groupId]/members/[id]` - Mendapatkan detail group member
- `PUT /api/groups/[groupId]/members/[id]` - Memperbarui group member
- `DELETE /api/groups/[groupId]/members/[id]` - Menghapus group member

### Group Meetings
- `GET /api/groups/[groupId]/meetings` - Mendapatkan daftar group meetings
- `POST /api/groups/[groupId]/meetings` - Membuat group meeting baru
- `GET /api/groups/[groupId]/meetings/[id]` - Mendapatkan detail group meeting
- `PUT /api/groups/[groupId]/meetings/[id]` - Memperbarui group meeting
- `DELETE /api/groups/[groupId]/meetings/[id]` - Menghapus group meeting

### Donations
- `GET /api/donations` - Mendapatkan daftar donations
- `POST /api/donations` - Membuat donation baru
- `GET /api/donations/[id]` - Mendapatkan detail donation
- `PUT /api/donations/[id]` - Memperbarui donation
- `DELETE /api/donations/[id]` - Menghapus donation

### Pledges
- `GET /api/pledges` - Mendapatkan daftar pledges
- `POST /api/pledges` - Membuat pledge baru
- `GET /api/pledges/[id]` - Mendapatkan detail pledge
- `PUT /api/pledges/[id]` - Memperbarui pledge
- `DELETE /api/pledges/[id]` - Menghapus pledge

### Donation Receipts
- `GET /api/receipts` - Mendapatkan daftar donation receipts (admin only)
- `POST /api/receipts` - Membuat donation receipt baru (admin only)
- `GET /api/receipts/[id]` - Mendapatkan detail donation receipt
- `PUT /api/receipts/[id]` - Memperbarui donation receipt (admin only)
- `DELETE /api/receipts/[id]` - Menghapus donation receipt (admin only)

### Schedules
- `GET /api/schedules` - Mendapatkan daftar schedules
- `POST /api/schedules` - Membuat schedule baru
- `GET /api/schedules/[id]` - Mendapatkan detail schedule
- `PUT /api/schedules/[id]` - Memperbarui schedule
- `DELETE /api/schedules/[id]` - Menghapus schedule (admin only)

### Shifts
- `GET /api/schedules/[scheduleId]/shifts` - Mendapatkan daftar shifts
- `POST /api/schedules/[scheduleId]/shifts` - Membuat shift baru
- `GET /api/schedules/[scheduleId]/shifts/[id]` - Mendapatkan detail shift
- `PUT /api/schedules/[scheduleId]/shifts/[id]` - Memperbarui shift
- `DELETE /api/schedules/[scheduleId]/shifts/[id]` - Menghapus shift

### Assignments
- `GET /api/schedules/[scheduleId]/assignments` - Mendapatkan daftar assignments
- `POST /api/schedules/[scheduleId]/assignments` - Membuat assignment baru
- `GET /api/schedules/[scheduleId]/assignments/[id]` - Mendapatkan detail assignment
- `PUT /api/schedules/[scheduleId]/assignments/[id]` - Memperbarui assignment
- `DELETE /api/schedules/[scheduleId]/assignments/[id]` - Menghapus assignment

### User Schedule
- `GET /api/users/[userId]/schedule` - Mendapatkan jadwal personal user

### Reports
- `GET /api/reports/donations` - Mendapatkan laporan donations (admin only)

### Dashboard
- `GET /api/dashboard/admin` - Mendapatkan data dashboard admin (admin only)
- `GET /api/dashboard/events` - Mendapatkan data dashboard events
- `GET /api/dashboard/prayer` - Mendapatkan data dashboard prayer requests
- `GET /api/dashboard/announcements` - Mendapatkan data dashboard announcements
- `GET /api/dashboard/groups` - Mendapatkan data dashboard small groups
- `GET /api/dashboard/donations` - Mendapatkan data dashboard donations
- `GET /api/dashboard/schedules` - Mendapatkan data dashboard scheduling