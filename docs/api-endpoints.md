# Referensi Endpoint API — Notea Backend

Basis URL lokal: `/api` (diproxy Vite ke backend Laravel 13 + Sanctum).
Autentikasi: `Authorization: Bearer <token>` untuk semua endpoint di dalam grup `auth:sanctum`.

## Publik (Tanpa Login)
- `GET /health` — Status layanan (`app: "Notea API"`).
- `POST /intake/{token}` — Submit form intake eksternal.
- `GET /public/boards/{token}` — Lihat papan Kanban publik read-only (mengecek `expires_at`).
- `POST /auth/register` — Registrasi akun baru.
- `POST /auth/login` — Login & terbitkan Sanctum token (`notea-web`).

## Autentikasi & Profil
- `GET /auth/me` — Data user aktif.
- `POST /auth/logout` — Cabut token aktif.
- `PATCH /auth/profile` — Perbarui profil user.
- `PATCH /auth/availability` — Atur status ketersediaan / OOO.
- `POST /auth/tokens` / `DELETE /auth/tokens/{tokenId}` — Kelola Personal Access Token.
- `POST /invitations/accept` — Terima undangan workspace via token.

## Workspace, Member & Otomasi
- `GET|POST /workspaces`
- `GET|POST /workspaces/{workspace}/projects`
- `POST /workspaces/{workspace}/projects/from-template`
- `GET /workspaces/{workspace}/members`
- `PATCH /workspaces/{workspace}/members/{user}/role`
- `DELETE /workspaces/{workspace}/members/{user}`
- `GET|POST /workspaces/{workspace}/invitations`
- `DELETE /workspaces/{workspace}/invitations/{invitation}`
- `GET|POST /workspaces/{workspace}/labels`, `PATCH|DELETE /labels/{label}`
- `GET /workspaces/{workspace}/activities`
- `GET /workspaces/{workspace}/analytics`
- `GET /workspaces/{workspace}/search`
- `GET|POST /workspaces/{workspace}/automations`, `PATCH|DELETE /automations/{automation}`
- `GET /workspaces/{workspace}/audit-logs`
- `GET|POST /workspaces/{workspace}/webhooks`, `PATCH|DELETE /webhooks/{webhook}` (URL divalidasi anti-SSRF)
- `GET /workspaces/{workspace}/export-json`
- `GET /workspaces/{workspace}/security`
- `POST /workspaces/{workspace}/custom-roles`
- `GET|POST /workspaces/{workspace}/checklist-templates`
- `GET|POST /workspaces/{workspace}/standups`
- `GET|POST /workspaces/{workspace}/goals`

## Notifikasi
- `GET /notifications`
- `POST /notifications/read-all`

## Proyek, Board, Kolom, Sprint & Milestone
- `GET /projects/{project}/board`
- `GET|POST /projects/{project}/boards`
- `POST /boards/{board}/columns`, `PATCH|DELETE /columns/{column}`
- `GET|POST /projects/{project}/sprints`, `PATCH|DELETE /sprints/{sprint}`
- `GET|POST /projects/{project}/milestones`, `PATCH|DELETE /milestones/{milestone}`
- `GET|POST /projects/{project}/docs`, `PATCH|DELETE /docs/{doc}`
- `GET|POST /projects/{project}/custom-fields`, `DELETE /custom-fields/{customField}`
- `GET|POST /projects/{project}/saved-views`, `DELETE /saved-views/{savedView}`
- `GET|POST /projects/{project}/releases`, `PATCH|DELETE /releases/{release}`
- `GET /releases/{release}/changelog` — Auto changelog dari task selesai.
- `GET|POST /projects/{project}/intake-forms`, `DELETE /intake-forms/{intakeForm}`
- `GET /projects/{project}/suite-analytics`
- `GET /projects/{project}/agile-metrics`
- `GET /projects/{project}/attachments`
- `GET /projects/{project}/trash`
- `GET /projects/{project}/export-csv` / `POST /projects/{project}/import-csv`
- `GET|POST /projects/{project}/chat`
- `POST /projects/{project}/public-link`
- `GET|POST /projects/{project}/whiteboard`, `DELETE /whiteboard/{noteId}`, `POST /whiteboard/{noteId}/convert-task`
- `GET|POST /projects/{project}/budget`

## Task, Subtask, Komentar, Lampiran & Dependensi
- `POST /projects/{project}/tasks`
- `POST /projects/{project}/tasks/bulk` (dibatasi scope board/project)
- `PATCH /tasks/{task}`
- `PATCH /tasks/{task}/move`
- `POST /tasks/{task}/duplicate`
- `DELETE /tasks/{task}`
- `POST /tasks/{taskId}/restore` / `DELETE /tasks/{taskId}/force`
- `POST /tasks/{task}/pin` / `POST /tasks/{task}/watch`
- `PATCH /tasks/{task}/approval`
- `POST /tasks/{task}/apply-checklist` (dibatasi scope workspace)
- `GET|POST /tasks/{task}/dependencies`, `DELETE /dependencies/{dependency}`
- `GET|POST /tasks/{task}/time-entries`, `PATCH /time-entries/{timeEntry}/stop`, `DELETE /time-entries/{timeEntry}`
- `POST /tasks/{task}/subtasks`, `PATCH /subtasks/{subtask}/toggle`, `DELETE /subtasks/{subtask}`
- `POST /tasks/{task}/comments`, `PATCH|DELETE /comments/{comment}`, `POST /comments/{comment}/reactions`
- `GET|POST /tasks/{task}/attachments`, `GET /attachments/{attachment}/download`, `DELETE /attachments/{attachment}`

## AI Studio (Lokal Deterministik)
- `POST /ai/breakdown`
- `GET /projects/{project}/ai-summary`
- `POST /projects/{project}/ai-duplicate-check`

## Onboarding Cepat Kolaborator Backend
1. Masuk ke folder `backend/`, jalankan `composer install`.
2. Salin `.env.example` ke `.env`, isi kredensial MySQL & Reverb lokal.
3. Jalankan `php artisan key:generate`, lalu `php artisan migrate --seed`.
4. Akun demo seed: `raka@notea.app`, `dina@notea.app`, `budi@notea.app`, `sari@notea.app`.
5. Jalankan `php artisan serve` dan `php artisan reverb:start` untuk realtime sync.
