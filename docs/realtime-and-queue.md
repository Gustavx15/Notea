# Blueprint Real-time Sync & Queue Optimization (Notea)

Panduan singkat untuk mengaktifkan sinkronisasi real-time (Laravel Reverb + Echo) dan background queue (Redis) pada backend Notea.

## 1. Real-time Sync (Laravel Reverb + Echo)

### Backend (`backend/`)
1. Pastikan paket `laravel/reverb` sudah terpasang (`composer require laravel/reverb`), lalu jalankan `php artisan reverb:install`.
2. Tambahkan variabel berikut pada `.env` lokal (jangan commit `.env`):
   ```env
   BROADCAST_CONNECTION=reverb
   REVERB_APP_ID=notea-local
   REVERB_APP_KEY=isi-app-key-lokal
   REVERB_APP_SECRET=isi-app-secret-lokal
   REVERB_HOST=127.0.0.1
   REVERB_PORT=8080
   REVERB_SCHEME=http
   ```
3. Jalankan server Reverb di terminal terpisah:
   ```powershell
   cd backend; php artisan reverb:start
   ```
4. Broadcast event utama pada channel privat `project.{projectId}` (otorisasi di `routes/channels.php` sesuai membership workspace):
   - `TaskMoved` (saat `PATCH /api/tasks/{taskId}/move`)
   - `TaskUpdated` (saat `PATCH /api/tasks/{taskId}`)
   - `TaskCreated` / `TaskDeleted` / `TaskRestored`
   - `CommentCreated` (untuk komentar & notifikasi `@mention`)

### Frontend (`frontend/`)
1. Pasang klien WebSocket:
   ```powershell
   cd frontend; npm install laravel-echo pusher-js
   ```
2. Tambahkan env Vite pada `.env.local`:
   ```env
   VITE_REVERB_APP_KEY=isi-app-key-lokal
   VITE_REVERB_HOST=127.0.0.1
   VITE_REVERB_PORT=8080
   VITE_REVERB_SCHEME=http
   ```
3. Berlangganan ke channel `private('project.' + activeProjectId)` saat `authMode === 'api'` dan panggil `loadBoardFromApi(...)` atau patch state lokal ketika event diterima.

## 2. Queue Optimization (Redis)

1. Ubah driver queue di `.env` backend:
   ```env
   QUEUE_CONNECTION=redis
   REDIS_HOST=127.0.0.1
   REDIS_PORT=6379
   ```
2. Offload pekerjaan berat/lambat ke Job yang mengimplementasikan `ShouldQueue`:
   - Pengiriman email undangan workspace (`SendWorkspaceInvitationMail`)
   - Dispatch webhook eksternal (`DispatchWebhookJob`)
   - Notifikasi in-app / email saat `@mention` dan pengingat deadline (`SendDeadlineReminderJob`)
   - Ekspor laporan CSV/PDF skala besar
3. Jalankan worker di terminal terpisah:
   ```powershell
   cd backend; php artisan queue:work --tries=3 --timeout=60
   ```
4. Untuk scheduler pengingat deadline harian, tambahkan jadwal di `routes/console.php` lalu jalankan `php artisan schedule:work` saat development.

## 3. Verifikasi Cepat
- Buka Notea di 2 tab browser dengan project yang sama → pindahkan satu kartu Kanban → tab kedua ikut berpindah tanpa refresh.
- Cek tabel `jobs` / `failed_jobs` (atau `php artisan queue:failed`) untuk memastikan job notifikasi/webhook berjalan bersih.
