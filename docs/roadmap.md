# Roadmap Pengembangan Notea

Blueprint pengembangan dibagi menjadi 4 fase agar fitur inti cepat jalan, stabil, dan mudah diuji sebelum masuk ke fitur real-time lanjutan.

## Phase 1 — Foundation & MVP Inti
- **Auth & Profil:** Register, login, logout, reset password (Laravel Sanctum).
- **Multi-Workspace & RBAC:** Buat workspace, switch workspace, undang member via email (`workspace_invitations`), kelola role (`owner`, `project_manager`, `member`).
- **Project & Kanban Board:** CRUD project, board, dan kolom default (`Backlog`, `To Do`, `In Progress`, `Review`, `Testing`, `Done`).
- **Task Management:** CRUD task, drag-and-drop antar kolom dan urutan (`dnd-kit`), assignee, priority, status, deadline, label, subtasks/checklist.
- **Dashboard Dasar:** Ringkasan `My Tasks`, daftar project aktif, dan progres per kolom.

## Phase 2 — Kolaborasi & Real-time
- **Komentar & `@mention`:** Diskusi di dalam task, balasan komentar, upload lampiran (`attachments`).
- **Activity Feed:** Riwayat otomatis setiap perubahan status, assignee, priority, deadline, dan komentar (`activities`).
- **Notification Center:** Notifikasi in-app otomatis saat dapat tugas baru, deadline mendekat, komentar baru, atau di-mention.
- **Real-time Sync:** Laravel Reverb + Echo agar perpindahan kartu Kanban, update task, dan komentar langsung muncul tanpa refresh.

## Phase 3 — Visualisasi, File & Laporan
- **Timeline / Gantt Chart:** Rentang `start_date`–`due_date`, milestone, progress bar, dan task dependency (`dependencies`).
- **Calendar View:** Tampilan harian, mingguan, dan bulanan dengan filter per project.
- **File Management:** Folder/galeri lampiran per project dengan preview dan download.
- **Analytics & Reporting:** Grafik penyelesaian tugas, distribusi beban kerja, task terlambat, dan laporan aktivitas per anggota (Recharts).

## Phase 4 — Automation, Time Tracking & Admin
- **Workflow Automation:** Rule trigger-action (contoh: saat task pindah ke `Done`, otomatis kirim notifikasi dan catat activity).
- **Time Tracking (Opsional):** Timer atau input manual durasi kerja (`time_entries`).
- **Super Admin Dashboard:** Monitoring workspace, jumlah user, dan `audit_logs` sistem.
- **Queue & Optimization:** Offload email, ekspor laporan, dan notifikasi ke queue Redis.
