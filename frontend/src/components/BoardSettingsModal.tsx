import { useState, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import type { BoardSummary, Column, Label } from '../types'

interface BoardSettingsModalProps {
  open: boolean
  boards: BoardSummary[]
  columns: Column[]
  labels: Label[]
  onClose: () => void
  onCreateBoard: (name: string) => Promise<void>
  onCreateColumn: (payload: { name: string; color: string; wip_limit: number | null }) => Promise<void>
  onUpdateColumn: (columnId: string, payload: { name?: string; wip_limit?: number | null }) => Promise<void>
  onDeleteColumn: (columnId: string) => Promise<void>
  onCreateLabel: (payload: { name: string; color: string }) => Promise<void>
  onDeleteLabel: (labelId: string) => Promise<void>
}

export function BoardSettingsModal({
  open,
  boards,
  columns,
  labels,
  onClose,
  onCreateBoard,
  onCreateColumn,
  onUpdateColumn,
  onDeleteColumn,
  onCreateLabel,
  onDeleteLabel,
}: BoardSettingsModalProps) {
  const [boardName, setBoardName] = useState('')
  const [colName, setColName] = useState('')
  const [colColor, setColColor] = useState('#6366f1')
  const [colWip, setColWip] = useState('')
  const [labelName, setLabelName] = useState('')
  const [labelColor, setLabelColor] = useState('#10b981')
  const [err, setErr] = useState('')

  if (!open) return null

  const run = async (fn: () => Promise<void>) => {
    setErr('')
    try {
      await fn()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Operasi gagal.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">Pengaturan Board, Kolom, WIP &amp; Label</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-xs">
          {err && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300">{err}</p>}

          <div className="space-y-2.5">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">Multi-Board ({boards.length})</h3>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                if (!boardName.trim()) return
                run(async () => {
                  await onCreateBoard(boardName.trim())
                  setBoardName('')
                })
              }}
              className="flex gap-2"
            >
              <input
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                placeholder="Tambah board baru (mis: QA Board)"
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 font-medium text-white hover:bg-indigo-500">
                <Plus className="h-3.5 w-3.5" /> Board
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">Kolom Kanban &amp; WIP Limit</h3>
            <div className="space-y-2">
              {columns.map((c) => (
                <div key={c.id} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="flex-1 font-medium text-slate-100">{c.name}</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="WIP"
                    defaultValue={c.wipLimit ?? ''}
                    onBlur={(e) =>
                      run(() => onUpdateColumn(c.id, { wip_limit: e.target.value ? Number(e.target.value) : null }))
                    }
                    className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center text-slate-200 focus:outline-none"
                    title="Batas WIP (opsional)"
                  />
                  <button type="button" onClick={() => run(() => onDeleteColumn(c.id))} className="rounded p-1 text-slate-500 hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                if (!colName.trim()) return
                run(async () => {
                  await onCreateColumn({ name: colName.trim(), color: colColor, wip_limit: colWip ? Number(colWip) : null })
                  setColName('')
                  setColWip('')
                })
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="Nama kolom baru"
                className="min-w-[140px] flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <input type="color" value={colColor} onChange={(e) => setColColor(e.target.value)} className="h-9 w-10 rounded-lg border border-slate-800 bg-slate-900" />
              <input
                type="number"
                min={1}
                value={colWip}
                onChange={(e) => setColWip(e.target.value)}
                placeholder="WIP"
                className="w-16 rounded-xl border border-slate-800 bg-slate-900 px-2 py-2 text-slate-100 focus:outline-none"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 font-medium text-slate-100 hover:bg-slate-700">
                <Plus className="h-3.5 w-3.5" /> Kolom
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">Label Workspace</h3>
            <div className="flex flex-wrap gap-2">
              {labels.map((l) => (
                <div key={l.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                  <span className="text-slate-200">{l.name}</span>
                  <button type="button" onClick={() => run(() => onDeleteLabel(l.id))} className="text-slate-500 hover:text-rose-400">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                if (!labelName.trim()) return
                run(async () => {
                  await onCreateLabel({ name: labelName.trim(), color: labelColor })
                  setLabelName('')
                })
              }}
              className="flex gap-2"
            >
              <input
                value={labelName}
                onChange={(e) => setLabelName(e.target.value)}
                placeholder="Nama label baru"
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <input type="color" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} className="h-9 w-10 rounded-lg border border-slate-800 bg-slate-900" />
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 font-medium text-slate-100 hover:bg-slate-700">
                <Plus className="h-3.5 w-3.5" /> Label
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}