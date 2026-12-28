import { useState, type FormEvent } from 'react'
import { Loader2, Mail, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react'
import type { Member, WorkspaceRole } from '../types'

export interface PendingInvitation {
  id: number
  email: string
  role: WorkspaceRole
  invited_by: string
  created_at: string
}

interface TeamPanelProps {
  workspaceName: string
  members: Member[]
  invitations: PendingInvitation[]
  currentUserId: string
  canManage: boolean
  isOwner: boolean
  onInvite: (email: string, role: WorkspaceRole) => Promise<string>
  onCancelInvitation: (invitationId: number) => Promise<void>
  onChangeRole: (memberId: string, role: WorkspaceRole) => Promise<void>
  onRemoveMember: (memberId: string) => Promise<void>
}

const ROLE_BADGE: Record<WorkspaceRole, { label: string; className: string }> = {
  owner: { label: 'Owner', className: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  project_manager: {
    label: 'Project Manager',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  member: { label: 'Member', className: 'bg-slate-800 text-slate-300 border-slate-700' },
}

export function TeamPanel({
  workspaceName,
  members,
  invitations,
  currentUserId,
  canManage,
  isOwner,
  onInvite,
  onCancelInvitation,
  onChangeRole,
  onRemoveMember,
}: TeamPanelProps) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<WorkspaceRole>('member')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setFeedback(null)

    try {
      const msg = await onInvite(email.trim(), role)
      setEmail('')
      setFeedback({ type: 'ok', text: msg })
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim undangan.',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">
          Anggota &amp; Role ({workspaceName})
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-xs text-slate-400 ring-1 ring-slate-800">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          RBAC aktif
        </span>
      </div>

      {canManage && (
        <form
          onSubmit={handleInviteSubmit}
          className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
        >
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <UserPlus className="h-3.5 w-3.5 text-indigo-400" />
            Undang Anggota Baru
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email anggota (contoh: budi@notea.app)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as WorkspaceRole)}
              className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500/60 focus:outline-none"
            >
              <option value="member">Member</option>
              <option value="project_manager">Project Manager</option>
              {isOwner && <option value="owner">Owner</option>}
            </select>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Undang
            </button>
          </div>
          {feedback && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                feedback.type === 'ok'
                  ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {members.map((member) => {
          const badge = ROLE_BADGE[member.role]
          const isSelf = member.id === currentUserId
          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${member.color}`}
                >
                  {member.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {member.name} {isSelf ? '(Kamu)' : ''}
                  </p>
                  <p className="truncate text-xs text-slate-400">{member.email}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isOwner && !isSelf ? (
                  <>
                    <select
                      value={member.role}
                      onChange={(e) =>
                        onChangeRole(member.id, e.target.value as WorkspaceRole)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-500/60 focus:outline-none"
                    >
                      <option value="member">Member</option>
                      <option value="project_manager">PM</option>
                      <option value="owner">Owner</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member.id)}
                      title="Keluarkan anggota"
                      className="rounded-lg p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {invitations.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Undangan Tertunda ({invitations.length})
          </h3>
          <div className="space-y-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-200">{inv.email}</p>
                  <p className="text-[11px] text-slate-500">
                    Role: {inv.role} • Diundang oleh {inv.invited_by}
                  </p>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onCancelInvitation(inv.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    Batal
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
