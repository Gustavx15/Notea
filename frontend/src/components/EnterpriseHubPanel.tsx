import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Activity,
  Bot,
  Download,
  KeyRound,
  Link2,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
} from 'lucide-react'
import { apiRequest } from '../lib/api'

interface EnterpriseHubPanelProps {
  authMode: 'api' | 'demo'
  workspaceId: string
  projectId: string
  projectName: string
  canManage: boolean
  onTaskCreated: () => Promise<void>
}

type HubTab = 'agile' | 'whiteboard' | 'ai' | 'okr' | 'security'

const NOTE_COLORS = ['#FEF3C7', '#E0F2FE', '#FCE7F3', '#DCFCE7', '#EDE9FE']

export function EnterpriseHubPanel({
  authMode,
  workspaceId,
  projectId,
  projectName,
  canManage,
  onTaskCreated,
}: EnterpriseHubPanelProps) {
  const [tab, setTab] = useState<HubTab>('agile')
  const [notice, setNotice] = useState<string | null>(null)

  // Agile & Standup state
  const [metrics, setMetrics] = useState<{
    avg_cycle_days: number
    total_tasks: number
    done_tasks: number
    velocity: { name: string; committed: number; completed: number }[]
    cfd: { column: string; count: number }[]
  } | null>(null)
  const [standups, setStandups] = useState<
    { id: number; user_name: string; yesterday?: string | null; today: string; blockers?: string | null; entry_date: string }[]
  >([])
  const [standupToday, setStandupToday] = useState('')
  const [standupYesterday, setStandupYesterday] = useState('')
  const [standupBlockers, setStandupBlockers] = useState('')
  const [publicLink, setPublicLink] = useState<string | null>(null)

  // Whiteboard & Chat state
  const [notes, setNotes] = useState<{ id: number; title: string; content: string; color: string }[]>([])
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0])
  const [messages, setMessages] = useState<{ id: number; user_name: string; body: string; created_at: string }[]>([])
  const [chatDraft, setChatDraft] = useState('')

  // AI Studio state
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiBreakdown, setAiBreakdown] = useState<{
    epic_title: string
    estimated_points: number
    stories: { title: string; points: number }[]
  } | null>(null)
  const [aiSummary, setAiSummary] = useState('')
  const [dupQuery, setDupQuery] = useState('')
  const [dupMatches, setDupMatches] = useState<{ task_key: string; title: string }[]>([])

  // OKR & Budget state
  const [goals, setGoals] = useState<
    { id: number; title: string; target_value: number; current_value: number; unit: string; due_date?: string | null }[]
  >([])
  const [goalTitle, setGoalTitle] = useState('')
  const [goalTarget, setGoalTarget] = useState('100')
  const [goalCurrent, setGoalCurrent] = useState('0')
  const [budgetData, setBudgetData] = useState<{
    budget: { budget_hours: number; budget_amount: number; currency: string }
    total_hours: number
    billable_hours: number
  } | null>(null)
  const [budgetHoursDraft, setBudgetHoursDraft] = useState('100')

  // Security & SaaS state
  const [security, setSecurity] = useState<{
    tokens: { id: number; name: string; created_at: string }[]
    custom_roles: { id: number; name: string; permissions: string[] }[]
    quota: { plan: string; projects_used: number; projects_limit: number; members_used: number; members_limit: number }
  } | null>(null)
  const [newTokenName, setNewTokenName] = useState('')
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [roleName, setRoleName] = useState('')
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [statusMessageDraft, setStatusMessageDraft] = useState('')
  const [oooUntilDraft, setOooUntilDraft] = useState('')

  const flash = (msg: string) => {
    setErrorNotice(null)
    setNotice(msg)
    setTimeout(() => setNotice(null), 3500)
  }

  const flashError = (err: unknown, fallback = 'Terjadi kesalahan saat menghubungi server.') => {
    setNotice(null)
    const msg = err instanceof Error && err.message ? err.message : fallback
    setErrorNotice(msg)
  }

  const loadTabData = useCallback(async () => {
    if (authMode !== 'api') return
    setErrorNotice(null)
    try {
      if (tab === 'agile') {
        const [m, s] = await Promise.all([
          apiRequest<typeof metrics>(`/projects/${projectId}/agile-metrics`),
          apiRequest<{ data: typeof standups }>(`/workspaces/${workspaceId}/standups`),
        ])
        setMetrics(m)
        setStandups(s.data)
      } else if (tab === 'whiteboard') {
        const [n, c] = await Promise.all([
          apiRequest<{ data: typeof notes }>(`/projects/${projectId}/whiteboard`),
          apiRequest<{ data: typeof messages }>(`/projects/${projectId}/chat`),
        ])
        setNotes(n.data)
        setMessages(c.data)
      } else if (tab === 'okr') {
        const [g, b] = await Promise.all([
          apiRequest<{ data: typeof goals }>(`/workspaces/${workspaceId}/goals`),
          apiRequest<typeof budgetData>(`/projects/${projectId}/budget`),
        ])
        setGoals(g.data)
        if (b) {
          setBudgetData(b)
          setBudgetHoursDraft(String(b.budget.budget_hours))
        }
      } else if (tab === 'security') {
        const sec = await apiRequest<typeof security>(`/workspaces/${workspaceId}/security`)
        setSecurity(sec)
      }
    } catch (err) {
      flashError(err, 'Gagal memuat data tab ini. Pastikan migrasi database terbaru sudah dijalankan.')
    }
  }, [authMode, projectId, workspaceId, tab])

  useEffect(() => {
    loadTabData()
  }, [loadTabData])

  const tabs: { id: HubTab; label: string; icon: typeof Activity }[] = [
    { id: 'agile', label: 'Agile & Standup', icon: Activity },
    { id: 'whiteboard', label: 'Whiteboard & Chat', icon: StickyNote },
    { id: 'ai', label: 'AI Studio', icon: Sparkles },
    { id: 'okr', label: 'OKR & Budget', icon: Target },
    { id: 'security', label: 'Security & SaaS', icon: ShieldCheck },
  ]

  const handleStandupSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!standupToday.trim()) return
    try {
      if (authMode === 'api') {
        await apiRequest(`/workspaces/${workspaceId}/standups`, {
          method: 'POST',
          body: JSON.stringify({
            yesterday: standupYesterday || null,
            today: standupToday.trim(),
            blockers: standupBlockers || null,
          }),
        })
        await loadTabData()
      } else {
        setStandups((prev) => [
          {
            id: Date.now(),
            user_name: 'Anda (Demo)',
            yesterday: standupYesterday,
            today: standupToday.trim(),
            blockers: standupBlockers,
            entry_date: new Date().toISOString().slice(0, 10),
          },
          ...prev,
        ])
      }
      setStandupYesterday('')
      setStandupToday('')
      setStandupBlockers('')
      flash('Standup harian tercatat.')
    } catch (err) {
      flashError(err, 'Gagal menyimpan standup.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E8EC] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap gap-1">
          {tabs.map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  tab === t.id
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#52525B] hover:bg-[#F4F5F7] hover:text-[#18181B]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            )
          })}
        </div>
        {notice && (
          <span className="rounded-full bg-[#EDF6F0] px-3 py-1 text-[11px] font-medium text-[#047857]">
            {notice}
          </span>
        )}
      </div>

      {errorNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs text-[#BE123C]">
          <span>{errorNotice}</span>
          <button type="button" onClick={() => setErrorNotice(null)} className="font-semibold hover:underline">
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: AGILE & STANDUP */}
      {tab === 'agile' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E6E8EC] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Rata-rata Cycle Time</p>
              <p className="mt-1 text-2xl font-bold text-[#18181B]">{metrics?.avg_cycle_days ?? 0} <span className="text-xs font-normal text-[#6B7280]">hari</span></p>
            </div>
            <div className="rounded-2xl border border-[#E6E8EC] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Progress Total</p>
              <p className="mt-1 text-2xl font-bold text-[#18181B]">{metrics?.done_tasks ?? 0}/{metrics?.total_tasks ?? 0}</p>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6E8EC] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Public Read-only Board</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                {publicLink ? (
                  <code className="truncate rounded bg-[#F4F5F7] px-2 py-1 text-[10px] text-[#18181B]">{publicLink}</code>
                ) : (
                  <span className="text-xs text-[#8B919C]">Belum dibuat</span>
                )}
                {canManage && authMode === 'api' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiRequest<{ path: string }>(`/projects/${projectId}/public-link`, { method: 'POST' })
                      setPublicLink(res.path)
                      flash('Link board publik dibuat.')
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    <Link2 className="h-3 w-3" /> Buat
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-[#18181B]">Cumulative Flow Snapshot (CFD)</h3>
              <div className="space-y-2.5">
                {(metrics?.cfd ?? []).map((c) => {
                  const pct = metrics && metrics.total_tasks > 0 ? Math.round((c.count / metrics.total_tasks) * 100) : 0
                  return (
                    <div key={c.column} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#18181B]">{c.column}</span>
                        <span className="text-[#6B7280]">{c.count} task ({pct}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#F1F2F4]">
                        <div className="h-full rounded-full bg-[#60A5FA]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
                {(!metrics || metrics.cfd.length === 0) && (
                  <p className="py-6 text-center text-xs text-[#8B919C]">Belum ada data CFD.</p>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#18181B]">Daily Standup Check-in</h3>
              <form onSubmit={handleStandupSubmit} className="space-y-2">
                <input value={standupYesterday} onChange={(e) => setStandupYesterday(e.target.value)} placeholder="Kemarin selesai apa?" className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <input required value={standupToday} onChange={(e) => setStandupToday(e.target.value)} placeholder="Hari ini mengerjakan apa?" className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <div className="flex gap-2">
                  <input value={standupBlockers} onChange={(e) => setStandupBlockers(e.target.value)} placeholder="Blocker (opsional)" className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                  <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]">Kirim</button>
                </div>
              </form>
              <div className="max-h-48 space-y-2 overflow-y-auto pt-1">
                {standups.map((s) => (
                  <div key={s.id} className="rounded-xl border border-[#F1F2F4] bg-[#FAFAFB] p-2.5 text-xs">
                    <div className="flex justify-between font-medium text-[#18181B]">
                      <span>{s.user_name}</span>
                      <span className="text-[10px] text-[#8B919C]">{s.entry_date}</span>
                    </div>
                    <p className="mt-1 text-[#52525B]">Hari ini: {s.today}</p>
                    {s.blockers && <p className="text-[#BE123C]">Blocker: {s.blockers}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WHITEBOARD & PROJECT CHAT */}
      {tab === 'whiteboard' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
              <StickyNote className="h-4 w-4 text-[#B45309]" /> Whiteboard / Sticky Notes
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!noteTitle.trim()) return
                try {
                  if (authMode === 'api') {
                    await apiRequest(`/projects/${projectId}/whiteboard`, {
                      method: 'POST',
                      body: JSON.stringify({ title: noteTitle.trim(), content: noteContent, color: noteColor }),
                    })
                    await loadTabData()
                  } else {
                    setNotes((prev) => [{ id: Date.now(), title: noteTitle.trim(), content: noteContent, color: noteColor }, ...prev])
                  }
                  setNoteTitle('')
                  setNoteContent('')
                } catch (err) {
                  flashError(err, 'Gagal menambahkan catatan whiteboard.')
                }
              }}
              className="space-y-2 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3"
            >
              <input required value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Judul ide..." className="w-full rounded-lg border border-[#E6E8EC] bg-white px-3 py-1.5 text-xs focus:outline-none" />
              <input value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="Detail singkat..." className="w-full rounded-lg border border-[#E6E8EC] bg-white px-3 py-1.5 text-xs focus:outline-none" />
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  {NOTE_COLORS.map((c) => (
                    <button key={c} type="button" onClick={() => setNoteColor(c)} className={`h-5 w-5 rounded-full border ${noteColor === c ? 'border-[#18181B] ring-2 ring-[#18181B]/20' : 'border-black/10'}`} style={{ backgroundColor: c }} />
                  ))}
                </div>
                <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] px-3 py-1 text-xs font-medium text-white">
                  <Plus className="h-3 w-3" /> Tempel
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {notes.map((n) => (
                <div key={n.id} className="flex flex-col justify-between rounded-xl border border-black/10 p-3.5 shadow-sm" style={{ backgroundColor: n.color }}>
                  <div>
                    <p className="text-xs font-semibold text-[#18181B]">{n.title}</p>
                    {n.content && <p className="mt-1 text-[11px] text-[#3F3F46]">{n.content}</p>}
                  </div>
                  <div className="mt-3 flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (authMode === 'api') {
                            const res = await apiRequest<{ task_key: string }>(`/whiteboard/${n.id}/convert-task`, { method: 'POST' })
                            await onTaskCreated()
                            flash(`Diubah menjadi task ${res.task_key}`)
                          }
                        } catch (err) {
                          flashError(err, 'Gagal mengonversi catatan menjadi task.')
                        }
                      }}
                      className="rounded-lg bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#18181B] hover:bg-white"
                    >
                      → Jadi Task
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (authMode === 'api') await apiRequest(`/whiteboard/${n.id}`, { method: 'DELETE' })
                          setNotes((prev) => prev.filter((x) => x.id !== n.id))
                        } catch (err) {
                          flashError(err, 'Gagal menghapus catatan whiteboard.')
                        }
                      }}
                      className="text-[#BE123C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex h-[460px] flex-col rounded-2xl border border-[#E6E8EC] bg-white p-4">
            <h3 className="mb-2 flex items-center gap-1.5 border-b border-[#F1F2F4] pb-2 text-sm font-semibold text-[#18181B]">
              <MessageCircle className="h-4 w-4 text-[#0369A1]" /> Chat Project
            </h3>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div key={m.id} className="rounded-xl bg-[#F4F5F7] px-3 py-2 text-xs">
                  <p className="font-semibold text-[#18181B]">{m.user_name}</p>
                  <p className="mt-0.5 text-[#3F3F46]">{m.body}</p>
                </div>
              ))}
              {messages.length === 0 && (
                <p className="py-12 text-center text-xs text-[#8B919C]">Mulai obrolan tim di {projectName}.</p>
              )}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!chatDraft.trim()) return
                try {
                  if (authMode === 'api') {
                    await apiRequest(`/projects/${projectId}/chat`, { method: 'POST', body: JSON.stringify({ body: chatDraft.trim() }) })
                    await loadTabData()
                  } else {
                    setMessages((prev) => [...prev, { id: Date.now(), user_name: 'Anda', body: chatDraft.trim(), created_at: '' }])
                  }
                  setChatDraft('')
                } catch (err) {
                  flashError(err, 'Gagal mengirim pesan chat.')
                }
              }}
              className="mt-2 flex gap-2 border-t border-[#F1F2F4] pt-2"
            >
              <input value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Tulis pesan..." className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
              <button type="submit" className="rounded-xl bg-[#18181B] p-2 text-white"><Send className="h-3.5 w-3.5" /></button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: AI STUDIO */}
      {tab === 'ai' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
              <Bot className="h-4 w-4 text-[#7C3AED]" /> AI Task Breakdown (Lokal)
            </h3>
            <div className="flex gap-2">
              <input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="Mis: Fitur pembayaran langganan Pro..." className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-xs focus:outline-none" />
              <button
                type="button"
                onClick={async () => {
                  if (!aiPrompt.trim()) return
                  if (authMode === 'api') {
                    const res = await apiRequest<NonNullable<typeof aiBreakdown>>('/ai/breakdown', { method: 'POST', body: JSON.stringify({ prompt: aiPrompt.trim() }) })
                    setAiBreakdown(res)
                  }
                }}
                className="rounded-xl bg-[#18181B] px-3 py-2 text-xs font-medium text-white"
              >
                Pecah
              </button>
            </div>
            {aiBreakdown && (
              <div className="space-y-2 rounded-xl border border-[#EDE9FE] bg-[#F5F3FF] p-3 text-xs">
                <p className="font-semibold text-[#18181B]">{aiBreakdown.epic_title} ({aiBreakdown.estimated_points} pts)</p>
                <ul className="space-y-1 text-[#3F3F46]">
                  {aiBreakdown.stories.map((st, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>• {st.title}</span>
                      <span className="font-mono text-[#6D28D9]">{st.points} pt</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#18181B]">AI Sprint Executive Summary</h3>
            <button
              type="button"
              onClick={async () => {
                if (authMode === 'api') {
                  const res = await apiRequest<{ summary: string }>(`/projects/${projectId}/ai-summary`)
                  setAiSummary(res.summary)
                }
              }}
              className="rounded-xl bg-[#18181B] px-3.5 py-2 text-xs font-medium text-white"
            >
              Generate Ringkasan
            </button>
            {aiSummary && (
              <pre className="whitespace-pre-wrap rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3 font-sans text-xs text-[#18181B]">
                {aiSummary}
              </pre>
            )}

            <div className="border-t border-[#F1F2F4] pt-3">
              <p className="mb-1.5 text-xs font-semibold text-[#18181B]">Deteksi Task Duplikat</p>
              <div className="flex gap-2">
                <input value={dupQuery} onChange={(e) => setDupQuery(e.target.value)} placeholder="Judul rencana task baru..." className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <button
                  type="button"
                  onClick={async () => {
                    if (authMode === 'api' && dupQuery.trim()) {
                      const res = await apiRequest<{ matches: typeof dupMatches }>(`/projects/${projectId}/ai-duplicate-check`, { method: 'POST', body: JSON.stringify({ title: dupQuery.trim() }) })
                      setDupMatches(res.matches)
                    }
                  }}
                  className="rounded-xl border border-[#E6E8EC] px-3 py-1.5 text-xs font-medium text-[#18181B]"
                >
                  Cek
                </button>
              </div>
              {dupMatches.length > 0 && (
                <div className="mt-2 space-y-1 text-xs text-[#B45309]">
                  {dupMatches.map((m) => (
                    <p key={m.task_key}>Mirip: <span className="font-mono font-semibold">{m.task_key}</span> {m.title}</p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: OKR & BUDGET */}
      {tab === 'okr' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
              <Target className="h-4 w-4 text-[#047857]" /> Goals / OKR Workspace
            </h3>
            {canManage && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!goalTitle.trim()) return
                  try {
                    if (authMode === 'api') {
                      await apiRequest(`/workspaces/${workspaceId}/goals`, {
                        method: 'POST',
                        body: JSON.stringify({ title: goalTitle.trim(), target_value: Number(goalTarget) || 100, current_value: Number(goalCurrent) || 0 }),
                      })
                      await loadTabData()
                    } else {
                      setGoals((prev) => [{ id: Date.now(), title: goalTitle.trim(), target_value: Number(goalTarget) || 100, current_value: Number(goalCurrent) || 0, unit: '%' }, ...prev])
                    }
                    setGoalTitle('')
                    flash('OKR ditambahkan.')
                  } catch (err) {
                    flashError(err, 'Gagal menambahkan OKR.')
                  }
                }}
                className="flex flex-wrap gap-2"
              >
                <input required value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Target OKR..." className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <input type="number" value={goalCurrent} onChange={(e) => setGoalCurrent(e.target.value)} className="w-16 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-2 py-1.5 text-xs" />
                <input type="number" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} className="w-16 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-2 py-1.5 text-xs" />
                <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white">Tambah</button>
              </form>
            )}
            <div className="space-y-2.5">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((Number(g.current_value) / Math.max(1, Number(g.target_value))) * 100))
                return (
                  <div key={g.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#18181B]">{g.title}</span>
                      <span className="text-[#6B7280]">{g.current_value}/{g.target_value} {g.unit} ({pct}%)</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#F1F2F4]">
                      <div className="h-full rounded-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#18181B]">Budget Jam &amp; Export JSON Backup</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#FAFAFB] p-3">
                <p className="text-[#6B7280]">Total Jam Tercatat</p>
                <p className="mt-0.5 text-lg font-bold text-[#18181B]">{budgetData?.total_hours ?? 0} jam</p>
              </div>
              <div className="rounded-xl bg-[#FAFAFB] p-3">
                <p className="text-[#6B7280]">Billable Hours</p>
                <p className="mt-0.5 text-lg font-bold text-[#047857]">{budgetData?.billable_hours ?? 0} jam</p>
              </div>
            </div>
            {canManage && authMode === 'api' && (
              <div className="flex gap-2">
                <input type="number" value={budgetHoursDraft} onChange={(e) => setBudgetHoursDraft(e.target.value)} className="w-28 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs" />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/projects/${projectId}/budget`, { method: 'POST', body: JSON.stringify({ budget_hours: Number(budgetHoursDraft) || 0 }) })
                      await loadTabData()
                      flash('Budget jam disimpan.')
                    } catch (err) {
                      flashError(err, 'Gagal menyimpan budget jam.')
                    }
                  }}
                  className="rounded-xl border border-[#E6E8EC] px-3 py-1.5 text-xs font-medium text-[#18181B]"
                >
                  Simpan Budget Jam
                </button>
              </div>
            )}
            {canManage && authMode === 'api' && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await apiRequest<Record<string, unknown>>(`/workspaces/${workspaceId}/export-json`)
                    const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `notea-workspace-${workspaceId}-backup.json`
                    a.click()
                    URL.revokeObjectURL(url)
                    flash('Backup JSON berhasil diunduh.')
                  } catch (err) {
                    flashError(err, 'Gagal mengekspor backup JSON.')
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-2 text-xs font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" /> Export Backup JSON (GDPR)
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SECURITY, TOKENS, CUSTOM ROLES & QUOTA */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
              <KeyRound className="h-4 w-4 text-[#0369A1]" /> API Tokens (Sanctum)
            </h3>
            {authMode === 'api' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!newTokenName.trim()) return
                  try {
                    const res = await apiRequest<{ token: string }>('/auth/tokens', { method: 'POST', body: JSON.stringify({ name: newTokenName.trim() }) })
                    setCreatedToken(res.token)
                    setNewTokenName('')
                    await loadTabData()
                    flash('API token dibuat.')
                  } catch (err) {
                    flashError(err, 'Gagal membuat API token.')
                  }
                }}
                className="flex gap-2"
              >
                <input required value={newTokenName} onChange={(e) => setNewTokenName(e.target.value)} placeholder="Nama token (mis: CLI Script)" className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white">Buat Token</button>
              </form>
            )}
            {createdToken && (
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[11px] text-[#15803D]">
                Salin sekarang: <code className="break-all font-mono font-semibold">{createdToken}</code>
              </div>
            )}
            <div className="space-y-1.5">
              {(security?.tokens ?? []).map((tok) => (
                <div key={tok.id} className="flex items-center justify-between rounded-xl border border-[#F1F2F4] bg-[#FAFAFB] px-3 py-2 text-xs">
                  <span className="font-medium text-[#18181B]">{tok.name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/auth/tokens/${tok.id}`, { method: 'DELETE' })
                        await loadTabData()
                        flash('Token dicabut.')
                      } catch (err) {
                        flashError(err, 'Gagal mencabut token.')
                      }
                    }}
                    className="text-[11px] text-[#BE123C] hover:underline"
                  >
                    Cabut
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#18181B]">Quota Paket &amp; Custom Roles</h3>
            {security && (
              <div className="space-y-2 rounded-xl bg-[#FAFAFB] p-3 text-xs">
                <p className="font-semibold text-[#18181B]">Paket: {security.quota.plan}</p>
                <p className="text-[#52525B]">Projects: {security.quota.projects_used} / {security.quota.projects_limit}</p>
                <p className="text-[#52525B]">Members: {security.quota.members_used} / {security.quota.members_limit}</p>
              </div>
            )}
            {canManage && authMode === 'api' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!roleName.trim()) return
                  try {
                    await apiRequest(`/workspaces/${workspaceId}/custom-roles`, {
                      method: 'POST',
                      body: JSON.stringify({ name: roleName.trim(), permissions: ['task:read', 'task:write', 'comment:write'] }),
                    })
                    setRoleName('')
                    await loadTabData()
                    flash('Custom role ditambahkan.')
                  } catch (err) {
                    flashError(err, 'Gagal menambahkan custom role.')
                  }
                }}
                className="flex gap-2"
              >
                <input required value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="Nama custom role (mis: QA Lead)" className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none" />
                <button type="submit" className="rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white">Tambah</button>
              </form>
            )}
            <div className="flex flex-wrap gap-1.5">
              {(security?.custom_roles ?? []).map((r) => (
                <span key={r.id} className="rounded-full border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-[11px] font-medium text-[#18181B]">
                  {r.name}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#18181B]">Status Ketersediaan / Out of Office (OOO)</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  if (authMode === 'api') {
                    await apiRequest('/auth/availability', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        status_message: statusMessageDraft.trim() || null,
                        out_of_office_until: oooUntilDraft || null,
                      }),
                    })
                  }
                  flash('Status ketersediaan diperbarui.')
                } catch (err) {
                  flashError(err, 'Gagal memperbarui status ketersediaan.')
                }
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                value={statusMessageDraft}
                onChange={(e) => setStatusMessageDraft(e.target.value)}
                placeholder="Pesan status (mis: Fokus rilis / Cuti)..."
                className="min-w-[220px] flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none"
              />
              <input
                type="date"
                value={oooUntilDraft}
                onChange={(e) => setOooUntilDraft(e.target.value)}
                className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-1.5 text-xs focus:outline-none"
              />
              <button type="submit" className="rounded-xl bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-white">
                Simpan Status
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
