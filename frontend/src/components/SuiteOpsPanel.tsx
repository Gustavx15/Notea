import { useState, type FormEvent } from 'react'
import { CheckCircle2, Layers, Link2, Plus, Rocket, Trash2, Upload, Webhook } from 'lucide-react'
import { apiRequest } from '../lib/api'
import type { IntakeForm, ReleaseItem, SuiteAnalytics, WebhookEndpoint } from '../types'

export function WorkloadBurndownPanel({ data }: { data: SuiteAnalytics | null }) {
  if (!data) {
    return (
      <div className="rounded-2xl border border-[#E6E8EC] bg-white p-10 text-center text-xs text-[#8B919C]">
        Memuat analitik sprint, burndown, dan workload...
      </div>
    )
  }

  const maxPts = Math.max(10, data.burndown.total_points, ...data.burndown.series.map((s) => Math.max(s.ideal, s.actual)))
  const w = 420
  const h = 150
  const pad = 20
  const toX = (idx: number) => pad + (idx / Math.max(1, data.burndown.series.length - 1)) * (w - pad * 2)
  const toY = (val: number) => h - pad - (val / maxPts) * (h - pad * 2)

  const idealLine = data.burndown.series.map((s, i) => `${toX(i)},${toY(s.ideal)}`).join(' ')
  const actualLine = data.burndown.series.map((s, i) => `${toX(i)},${toY(s.actual)}`).join(' ')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#18181B]">Sprint Burndown</h2>
              <p className="text-[11px] text-[#6B7280]">{data.burndown.sprint_name} • {data.burndown.remaining_points}/{data.burndown.total_points} pts tersisa</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-[#6B7280]">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#CBD5E1]" /> Ideal</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#18181B]" /> Aktual</span>
            </div>
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full">
            <polyline fill="none" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="4 4" points={idealLine} />
            <polyline fill="none" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={actualLine} />
            {data.burndown.series.map((pt, i) => (
              <g key={pt.day}>
                <circle cx={toX(i)} cy={toY(pt.actual)} r="3.5" fill="#18181B" />
                <text x={toX(i)} y={h - 4} textAnchor="middle" fontSize="9" fill="#8B919C">{pt.day}</text>
              </g>
            ))}
          </svg>
        </div>

        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
            <Layers className="h-4 w-4 text-[#7C3AED]" /> Progress Epic ({data.epics.length})
          </h2>
          {data.epics.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#8B919C]">Belum ada task bertipe Epic. Buat task bertipe Epic dan hubungkan child task via parent.</p>
          ) : (
            <div className="space-y-3">
              {data.epics.map((ep) => (
                <div key={ep.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-[#18181B]">
                      <span className="mr-1.5 font-mono text-[10px] text-[#6B7280]">{ep.task_key}</span>
                      {ep.title}
                    </span>
                    <span className="shrink-0 font-semibold text-[#52525B]">{ep.children_done}/{ep.children_total} ({ep.progress_pct}%)</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F1F2F4]">
                    <div className="h-full rounded-full bg-[#7C3AED]" style={{ width: `${ep.progress_pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h2 className="mb-3 text-sm font-semibold text-[#18181B]">Workload / Kapasitas Tim</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.workload.map((m) => (
            <div key={m.user_id} className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3.5">
              <p className="truncate text-xs font-semibold text-[#18181B]">{m.name}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[#18181B]">{m.open_tasks}</span>
                <span className="text-[11px] text-[#6B7280]">task aktif</span>
              </div>
              <p className="mt-1 text-[10.5px] text-[#6B7280]">
                {m.done_tasks} selesai • {m.story_points} pts • <span className="text-[#BE123C]">{m.urgent_count} urgent</span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ReleasesPanel({
  releases,
  canManage,
  onCreate,
  onToggleStatus,
  onDelete,
}: {
  releases: ReleaseItem[]
  canManage: boolean
  onCreate: (payload: { name: string; release_date?: string; notes?: string }) => Promise<void>
  onToggleStatus: (r: ReleaseItem) => Promise<void>
  onDelete: (id: number) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await onCreate({ name: name.trim(), release_date: date || undefined, notes: notes || undefined })
    setName('')
    setDate('')
    setNotes('')
  }

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
        <Rocket className="h-4 w-4 text-[#0369A1]" /> Releases / Fix Versions ({releases.length})
      </h2>

      {canManage && (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-2 rounded-2xl border border-[#E6E8EC] bg-white p-4 sm:grid-cols-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Versi (mis: v1.0.0)" className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-xs text-[#18181B] focus:outline-none" />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-xs text-[#18181B] focus:outline-none" />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan rilis singkat..." className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-xs text-[#18181B] focus:outline-none" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#18181B] px-3 py-2 text-xs font-medium text-white hover:bg-[#27272A]">
            <Plus className="h-3.5 w-3.5" /> Buat Release
          </button>
        </form>
      )}

      <div className="space-y-2">
        {releases.map((r) => (
          <ReleaseCard
            key={r.id}
            release={r}
            canManage={canManage}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
          />
        ))}
        {releases.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D5D8DE] bg-white/60 px-6 py-12 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#4F6DF5]/15 text-[#7A94FF]">
              <Rocket className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-[#18181B]">Belum ada versi rilis</p>
            <p className="max-w-sm text-xs text-[#8B919C]">
              Catat target rilis pertama project ini di atas, misalnya <span className="font-mono text-[#6B7280]">v1.0.0 — MVP Launch</span>.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function ReleaseCard({
  release: r,
  canManage,
  onToggleStatus,
  onDelete,
}: {
  release: ReleaseItem
  canManage: boolean
  onToggleStatus: (release: ReleaseItem) => Promise<void>
  onDelete: (id: number) => Promise<void>
}) {
  const [changelog, setChangelog] = useState<string | null>(null)
  const [loadingChangelog, setLoadingChangelog] = useState(false)
  const [changelogErr, setChangelogErr] = useState<string | null>(null)

  const handleLoadChangelog = async () => {
    if (changelog !== null) {
      setChangelog(null)
      return
    }
    setLoadingChangelog(true)
    setChangelogErr(null)
    try {
      const res = await apiRequest<{ markdown: string }>(`/releases/${r.id}/changelog`)
      setChangelog(res.markdown)
    } catch (err) {
      setChangelogErr(err instanceof Error ? err.message : 'Gagal memuat changelog.')
    } finally {
      setLoadingChangelog(false)
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-[#E6E8EC] bg-white px-4 py-3.5 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-[#18181B]">{r.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.status === 'released' ? 'bg-[#EDF6F0] text-[#047857]' : 'bg-[#EFF6FC] text-[#1D4ED8]'}`}>
              {r.status === 'released' ? 'Released' : 'Planned'}
            </span>
            <span className="text-[11px] text-[#6B7280]">{r.task_count ?? 0} task</span>
          </div>
          {r.notes && <p className="mt-1 text-[11px] text-[#6B7280]">{r.notes}</p>}
        </div>
        <div className="flex items-center gap-2">
          {r.release_date && <span className="text-[11px] text-[#8B919C]">{r.release_date}</span>}
          <button
            type="button"
            onClick={handleLoadChangelog}
            disabled={loadingChangelog}
            className="rounded-lg border border-[#E6E8EC] px-2.5 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F4F5F7] disabled:opacity-60"
          >
            {loadingChangelog ? 'Memuat...' : changelog !== null ? 'Tutup Changelog' : 'Changelog'}
          </button>
          {canManage && (
            <>
              <button type="button" onClick={() => onToggleStatus(r)} className="inline-flex items-center gap-1 rounded-lg border border-[#E6E8EC] px-2.5 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F4F5F7]">
                <CheckCircle2 className="h-3 w-3" /> {r.status === 'released' ? 'Unrelease' : 'Tandai Rilis'}
              </button>
              <button type="button" onClick={() => onDelete(r.id)} className="rounded-lg p-1.5 text-[#BE123C] hover:bg-[#FFF1F2]">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
      {changelogErr && <p className="text-[11px] text-[#BE123C]">{changelogErr}</p>}
      {changelog !== null && (
        <pre className="max-h-52 overflow-auto rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3 font-mono text-[11px] whitespace-pre-wrap text-[#18181B]">
          {changelog}
        </pre>
      )}
    </div>
  )
}

export function WebhooksIntakePanel({
  webhooks,
  intakeForms,
  canManage,
  onCreateWebhook,
  onDeleteWebhook,
  onCreateIntake,
  onDeleteIntake,
  onImportCsv,
  onCreateFromTemplate,
}: {
  webhooks: WebhookEndpoint[]
  intakeForms: IntakeForm[]
  canManage: boolean
  onCreateWebhook: (payload: { name: string; target_url: string; event_type: WebhookEndpoint['event_type'] }) => Promise<void>
  onDeleteWebhook: (id: number) => Promise<void>
  onCreateIntake: (payload: { title: string; description?: string }) => Promise<void>
  onDeleteIntake: (id: number) => Promise<void>
  onImportCsv: (csvText: string) => Promise<void>
  onCreateFromTemplate: (payload: { name: string; key: string; template: 'software_sprint' | 'marketing_campaign' | 'bug_tracker' | 'design_request' }) => Promise<void>
}) {
  const [whName, setWhName] = useState('')
  const [whUrl, setWhUrl] = useState('')
  const [whEvent, setWhEvent] = useState<WebhookEndpoint['event_type']>('all')
  const [formTitle, setFormTitle] = useState('')
  const [csvText, setCsvText] = useState('')
  const [tplName, setTplName] = useState('')
  const [tplKey, setTplKey] = useState('')
  const [tplType, setTplType] = useState<'software_sprint' | 'marketing_campaign' | 'bug_tracker' | 'design_request'>('software_sprint')

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
          <Webhook className="h-4 w-4 text-[#0369A1]" /> Webhooks (Slack / Discord)
        </h3>
        {canManage && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!whName.trim() || !whUrl.trim()) return
              await onCreateWebhook({ name: whName.trim(), target_url: whUrl.trim(), event_type: whEvent })
              setWhName('')
              setWhUrl('')
            }}
            className="space-y-2"
          >
            <input required value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="Nama webhook (mis: Discord Dev)" className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
            <input required type="url" value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="URL endpoint webhook" className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
            <div className="flex gap-2">
              <select value={whEvent} onChange={(e) => setWhEvent(e.target.value as WebhookEndpoint['event_type'])} className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1.5 text-xs">
                <option value="all">Semua event</option>
                <option value="task_created">Task dibuat</option>
                <option value="task_moved_to_done">Task selesai</option>
                <option value="comment_added">Komentar baru</option>
              </select>
              <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]">Tambah</button>
            </div>
          </form>
        )}
        <div className="space-y-1.5">
          {webhooks.map((wh) => (
            <div key={wh.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F2F4] bg-[#FAFAFB] px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-[#18181B]">{wh.name}</p>
                <p className="truncate text-[10px] text-[#6B7280]">{wh.event_type} • {wh.target_url}</p>
              </div>
              {canManage && (
                <button type="button" onClick={() => onDeleteWebhook(wh.id)} className="text-[#BE123C]"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
          <Link2 className="h-4 w-4 text-[#047857]" /> Public Intake Forms
        </h3>
        {canManage && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!formTitle.trim()) return
              await onCreateIntake({ title: formTitle.trim() })
              setFormTitle('')
            }}
            className="flex gap-2"
          >
            <input required value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Judul form (mis: Laporan Bug Publik)" className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
            <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]">Buat</button>
          </form>
        )}
        <div className="space-y-1.5">
          {intakeForms.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F2F4] bg-[#FAFAFB] px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-[#18181B]">{f.title}</p>
                <p className="truncate font-mono text-[10px] text-[#6B7280]">POST /api/intake/{f.token}</p>
              </div>
              {canManage && (
                <button type="button" onClick={() => onDeleteIntake(f.id)} className="text-[#BE123C]"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
          <Upload className="h-4 w-4 text-[#B45309]" /> Import Task dari CSV
        </h3>
        <p className="text-[11px] text-[#6B7280]">Format per baris: <code className="rounded bg-[#F4F5F7] px-1">Judul Task, priority</code> (low/medium/high/urgent)</p>
        <textarea rows={4} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder="Fix login mobile, urgent&#10;Tulis dokumentasi API, medium" className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-2.5 font-mono text-xs focus:outline-none" />
        {canManage && (
          <button
            type="button"
            onClick={async () => {
              if (!csvText.trim()) return
              await onImportCsv(csvText)
              setCsvText('')
            }}
            className="rounded-xl bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]"
          >
            Import ke Kolom Pertama
          </button>
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="text-sm font-semibold text-[#18181B]">Buat Project dari Template</h3>
        {canManage ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!tplName.trim() || !tplKey.trim()) return
              await onCreateFromTemplate({ name: tplName.trim(), key: tplKey.trim().toUpperCase(), template: tplType })
              setTplName('')
              setTplKey('')
            }}
            className="space-y-2"
          >
            <div className="grid grid-cols-3 gap-2">
              <input required value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Nama Project" className="col-span-2 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
              <input required maxLength={10} value={tplKey} onChange={(e) => setTplKey(e.target.value)} placeholder="KEY" className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 font-mono text-xs uppercase focus:outline-none" />
            </div>
            <div className="flex gap-2">
              <select value={tplType} onChange={(e) => setTplType(e.target.value as typeof tplType)} className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1.5 text-xs">
                <option value="software_sprint">Software Sprint</option>
                <option value="marketing_campaign">Marketing Campaign</option>
                <option value="bug_tracker">Bug Tracker</option>
                <option value="design_request">Design Request</option>
              </select>
              <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]">Buat</button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-[#8B919C]">Hanya Owner / Project Manager yang bisa membuat project dari template.</p>
        )}
      </div>
    </div>
  )
}
