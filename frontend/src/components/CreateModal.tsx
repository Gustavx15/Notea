import { useState, type FormEvent } from 'react'
import { Loader2, X } from 'lucide-react'

interface CreateModalProps {
  type: 'workspace' | 'project' | null
  onClose: () => void
  onCreateWorkspace: (payload: { name: string; description: string }) => Promise<void>
  onCreateProject: (payload: {
    name: string
    key: string
    description: string
    color: string
  }) => Promise<void>
}

const COLOR_OPTIONS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#8b5cf6']

export function CreateModal({
  type,
  onClose,
  onCreateWorkspace,
  onCreateProject,
}: CreateModalProps) {
  const [name, setName] = useState('')
  const [projectKey, setProjectKey] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLOR_OPTIONS[0])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!type) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setError(null)
    setLoading(true)

    try {
      if (type === 'workspace') {
        await onCreateWorkspace({ name: name.trim(), description: description.trim() })
      } else {
        const cleanKey = projectKey.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        if (!cleanKey) {
          setError('Kode project wajib berisi huruf/angka (contoh: APP).')
          setLoading(false)
          return
        }
        await onCreateProject({
          name: name.trim(),
          key: cleanKey.slice(0, 10),
          description: description.trim(),
          color,
        })
      }
      setName('')
      setProjectKey('')
      setDescription('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            {type === 'workspace' ? 'Buat Workspace Baru' : 'Buat Project Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              {type === 'workspace' ? 'Nama Workspace' : 'Nama Project'}
            </span>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => {
                const v = e.target.value
                setName(v)
                if (type === 'project' && !projectKey) {
                  setProjectKey(
                    v
                      .replace(/[^a-zA-Z0-9]/g, '')
                      .toUpperCase()
                      .slice(0, 3),
                  )
                }
              }}
              placeholder={
                type === 'workspace' ? 'Contoh: Tim Produk' : 'Contoh: Aplikasi Mobile'
              }
              className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </label>

          {type === 'project' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Kode Project (Key)
                </span>
                <input
                  required
                  maxLength={10}
                  value={projectKey}
                  onChange={(e) =>
                    setProjectKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="Contoh: NTA"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-sm uppercase text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Warna</span>
                <div className="flex gap-2">
                  {COLOR_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      className={`h-7 w-7 rounded-full transition ${
                        color === hex ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-950' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Deskripsi (opsional)</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ringkasan singkat..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {type === 'workspace' ? 'Buat Workspace' : 'Buat Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
