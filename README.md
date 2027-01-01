# GBI Anggur Baru — Aplikasi Web Internal

Aplikasi web internal untuk GBI Jemaat Anggur Baru: dasbor pelayanan, data jemaat dan peran, jadwal pelayanan, absensi, kelompok, persembahan, doa, pengumuman, acara, dan laporan.

Untuk siapa: pengurus dan tim pelayanan GBI Jemaat Anggur Baru. Repo ini publik, jadi jangan pernah commit data jemaat asli, kredensial, atau secret ke repo.

## Menjalankan lokal

Prasyarat: Node.js 18+, npm, dan Docker (untuk PostgreSQL) atau database PostgreSQL lokal.

1. `npm install`
2. `cp .env.example .env`, lalu isi `DATABASE_URL`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, dan `NEXT_PUBLIC_BETTER_AUTH_URL`.
3. Jalankan database: `npm run db:up`
4. Dorong skema: `npm run db:push`
5. `npm run dev`, lalu buka http://localhost:3000.

Build produksi: `npm run build`, lalu `npm start`.

## Yang ada di aplikasi

- **Autentikasi dan peran:** daftar/masuk, manajemen user, roles, dan profil.
- **Pelayanan:** jadwal, shift, penugasan, dan absensi.
- **Jemaat:** kelompok/meetings, anggota kelompok, dan pelayanan (ministries).
- **Keuangan dan ibadah:** persembahan (donations), pledges, receipts, laporan donasi.
- **Komunikasi:** pengumuman, acara & registrasi, permintaan doa, notifikasi.

## Tech stack

Next.js 15.5 (App Router, Turbopack), TypeScript, Better Auth, Drizzle ORM + PostgreSQL, Tailwind CSS v4, shadcn/ui, Docker.

<details>
<summary>Skrip, struktur, dan dokumentasi</summary>

### Skrip

```bash
npm run dev         # server pengembangan
npm run build       # build produksi
npm start           # menjalankan hasil build
npm run lint        # ESLint
npm run db:up       # PostgreSQL via Docker
npm run db:down     # hentikan PostgreSQL
npm run db:push     # dorong skema Drizzle
npm run db:generate # buat file migrasi
npm run db:studio   # Drizzle Studio
npm run db:reset    # drop + push skema (hati-hati)
npm run docker:up   # seluruh stack via Docker Compose
npm run docker:down # hentikan semua container
```

### Struktur penting

```text
app/                    halaman dan API routes (auth, users, roles, schedules, attendance, groups, ministries, donations, pledges, prayer, announcements, events, registrations, notifications, dashboard)
components/             komponen UI (shadcn/ui) dan layout dashboard
db/                     koneksi dan skema Drizzle (auth, profiles, roles, schedules, groups, ministries, donations, events, announcements, prayer, audit)
lib/                    auth, auth-client, middleware, utils
documentation/          dokumen alur aplikasi, arsitektur backend, guideline frontend/keamanan, kebutuhan proyek
docker-compose.yaml     layanan postgres, postgres-dev (profil dev), app
API_DOCS.md             dokumentasi endpoint API
```

Dokumentasi lain: [API_DOCS.md](API_DOCS.md), [documentation/app_flow_document.md](documentation/app_flow_document.md), [documentation/backend_structure_document.md](documentation/backend_structure_document.md), [documentation/security_guideline_document.md](documentation/security_guideline_document.md).

</details>
