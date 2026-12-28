# Notea

Multi-tenant project management and real-time Kanban SaaS built with React, Tailwind CSS, and Laravel.

## Konsep Utama
- **Multi-workspace (Multi-tenancy):** satu akun bisa tergabung ke banyak workspace dengan role berbeda melalui tabel relasi `workspace_members`.
- **RBAC:** `Super Admin`, `Workspace Owner`, `Project Manager`, dan `Member`.
- **Modul Inti:** Workspace, Project, Kanban Board (drag-and-drop), Task Detail (subtasks, checklist, label, attachment, history), Komentar & `@mention`, Timeline/Gantt, Calendar, Notification Center, Analytics, File Management, dan Workflow Automation.

## Tech Stack
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, `dnd-kit`, Recharts
- **Backend:** Laravel, Laravel Sanctum, Laravel Reverb + Echo, Redis (cache & queue)
- **Database:** MySQL / PostgreSQL

## Struktur Monorepo
```text
Notea/
├── frontend/   # React + Vite + Tailwind CSS
├── backend/    # Laravel API & WebSocket (Reverb)
└── docs/       # Skema database, ERD, arsitektur API, dan roadmap MVP
```

## Dokumentasi Awal
- `docs/roadmap.md` — tahapan pengembangan Phase 1 (MVP) sampai Phase 4
- `docs/database-schema.md` — rancangan 22 tabel relasional, relasi utama, dan aturan multi-tenancy

## Alur Branch
- `main` — rilis stabil
- `dev` — integrasi fitur harian
- `feat/<nama-fitur>` — pengerjaan fitur baru

## Menjalankan Lokal (Ringkasan)
1. **Frontend:** masuk ke `frontend/`, jalankan `npm install` lalu `npm run dev`.
2. **Backend:** masuk ke `backend/`, siapkan `.env` dari `.env.example`, lalu jalankan `composer install`, `php artisan key:generate`, `php artisan migrate`, dan `php artisan serve`.

## Lisensi
MIT
