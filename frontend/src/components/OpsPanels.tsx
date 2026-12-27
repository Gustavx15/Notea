import { useState, type FormEvent } from 'react'
import { ArchiveRestore, Plus, Shield, Trash2, Zap } from 'lucide-react'
import type { AuditLogEntry, AutomationRule, TrashedTask } from '../types'

export function ArchivePanel({
  items,
  canManage,
  onRestore,
  onForceDelete,
}: {
  items: TrashedTask[]
  canManage: boolean
  onRestore: (id: number) => Promise<void>
  onForceDelete: (id: number) => Promise<void>
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-white">Arsip / Trash Task ({items.length})</h2>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-14 text-center text-xs text-slate-500">
          Tidak ada task di arsip.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-4 py-3 text-xs">
              <div>
                <p className="font-medium text-slate-100">
                  <span className="mr-2 font-mono text-indigo-300">{t.task_key}</span>
                  {t.title}
                </p>
                <p className="text-[11px] text-slate-500">Priority: {t.priority} • Type: {t.issue_type ?? 'task'}</p>
              </div>
              {canManage && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onRestore(t.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-emerald-300 hover:bg-emerald-600/30"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" /> Pulihkan
                  </button>
                  <button
                    type="button"
                    onClick={() => onForceDelete(t.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-rose-300 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus Permanen
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AutomationsPanel({
  rules,
  canManage,
  onCreate,
  onToggle,
  onDelete,
}: {
  rules: AutomationRule[]
  canManage: boolean
  onCreate: (payload: {
    name: string
    trigger_event: AutomationRule['trigger_event']
    action_type: AutomationRule['action_type']
  }) => Promise<void>
  onToggle: (rule: AutomationRule) => Promise<void>
  onDelete: (id: number) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState<AutomationRule['trigger_event']>('task_moved_to_done')
  const [action, setAction] = useState<AutomationRule['action_type']>('notify_assignees')

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await onCreate({ name: name.trim(), trigger_event: trigger, action_type: action })
    setName('')
  }

  return (
    <div className="space-y-4">
      <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
        <Zap className="h-4 w-4 text-amber-400" /> Workflow Automations ({rules.length})
      </h2>

      {canManage && (
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 sm:grid-cols-4">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama aturan (mis: Info Selesai)"
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <select
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as AutomationRule['trigger_event'])}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:outline-none"
          >
            <option value="task_moved_to_done">Saat task pindah ke Done</option>
            <option value="task_moved">Saat task dipindahkan</option>
            <option value="task_created">Saat task dibuat</option>
          </select>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as AutomationRule['action_type'])}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:outline-none"
          >
            <option value="notify_assignees">Kirim notifikasi ke assignee</option>
            <option value="log_activity">Catat activity log</option>
          </select>
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">
            <Plus className="h-3.5 w-3.5" /> Buat Rule
          </button>
        </form>
      )}

      <div className="space-y-2">
        {rules.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/60 px-4 py-3 text-xs">
            <div>
              <p className="font-medium text-slate-100">{r.name}</p>
              <p className="text-[11px] text-slate-400">Trigger: {r.trigger_event} → Aksi: {r.action_type}</p>
            </div>
            {canManage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggle(r)}
                  className={`rounded-lg px-2.5 py-1 font-medium ${r.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}
                >
                  {r.is_active ? 'Aktif' : 'Nonaktif'}
                </button>
                <button type="button" onClick={() => onDelete(r.id)} className="rounded p-1 text-slate-500 hover:text-rose-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
        {rules.length === 0 && <p className="text-xs text-slate-500">Belum ada aturan otomasi.</p>}
      </div>
    </div>
  )
}

export function AdminAuditPanel({
  logs,
  system,
}: {
  logs: AuditLogEntry[]
  system: { total_users: number; total_workspaces: number; total_projects: number; total_tasks: number } | null
}) {
  return (
    <div className="space-y-5">
      <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
        <Shield className="h-4 w-4 text-emerald-400" /> Audit Logs &amp; Monitoring
      </h2>
      {system && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Total Users', system.total_users],
            ['Total Workspaces', system.total_workspaces],
            ['Total Projects', system.total_projects],
            ['Total Tasks', system.total_tasks],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-1 text-2xl font-semibold text-white">{val}</p>
            </div>
          ))}
        </div>
      )}
      <div className="space-y-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        {logs.map((log) => (
          <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-2 text-xs last:border-0 last:pb-0">
            <span className="text-slate-200">
              <strong className="text-white">{log.actor_name}</strong> — <span className="font-mono text-indigo-300">{log.event}</span>
              {log.target_type ? ` (${log.target_type} #${log.target_id})` : ''}
            </span>
            <span className="text-[11px] text-slate-500">{log.created_at.slice(0, 19).replace('T', ' ')}</span>
          </div>
        ))}
        {logs.length === 0 && <p className="text-xs text-slate-500">Belum ada audit log.</p>}
      </div>
    </div>
  )
}

export function ProfileSettingsPanel({
  currentName,
  onSaveProfile,
  onAcceptToken,
}: {
  currentName: string
  onSaveProfile: (payload: { name: string; current_password?: string; new_password?: string }) => Promise<string>
  onAcceptToken: (token: string) => Promise<string>
}) {
  const [name, setName] = useState(currentName)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [token, setToken] = useState('')
  const [msg, setMsg] = useState('')

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault()
          setMsg(await onSaveProfile({ name, current_password: currentPassword || undefined, new_password: newPassword || undefined }))
          setCurrentPassword('')
          setNewPassword('')
        }}
        className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 text-xs"
      >
        <h2 className="text-sm font-semibold text-white">Profil &amp; Password</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:outline-none" />
        <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Password saat ini (opsional)" className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:outline-none" />
        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Password baru min. 8 karakter" className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:outline-none" />
        <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500">Simpan Profil</button>
        {msg && <p className="text-emerald-300">{msg}</p>}
      </form>

      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault()
          if (!token.trim()) return
          setMsg(await onAcceptToken(token.trim()))
          setToken('')
        }}
        className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 text-xs"
      >
        <h2 className="text-sm font-semibold text-white">Terima Undangan Workspace</h2>
        <p className="text-slate-400">Masukkan token undangan yang kamu terima untuk bergabung ke workspace lain.</p>
        <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token undangan" className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:outline-none" />
        <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-500">Gabung Workspace</button>
      </form>
    </div>
  )
}