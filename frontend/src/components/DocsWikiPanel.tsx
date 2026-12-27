import { useState, type FormEvent } from 'react'
import { FileText, Plus, Save, Trash2 } from 'lucide-react'
import type { DocItem } from '../types'

interface DocsWikiPanelProps {
  docs: DocItem[]
  onCreate: (payload: { title: string; category: string; content: string }) => Promise<void>
  onUpdate: (id: number, payload: { title: string; category: string; content: string }) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function DocsWikiPanel({ docs, onCreate, onUpdate, onDelete }: DocsWikiPanelProps) {
  const [selectedId, setSelectedId] = useState<number | null>(docs[0]?.id ?? null)
  const [isCreating, setIsCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('PRD')
  const [content, setContent] = useState('')

  const activeDoc = docs.find((d) => d.id === selectedId) ?? docs[0] ?? null

  const startNew = () => {
    setIsCreating(true)
    setTitle('')
    setCategory('PRD')
    setContent('')
  }

  const handleSaveNew = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await onCreate({ title: title.trim(), category, content })
    setIsCreating(false)
    setTitle('')
    setContent('')
  }

  const handleSelectDoc = (doc: DocItem) => {
    setIsCreating(false)
    setSelectedId(doc.id)
    setTitle(doc.title)
    setCategory(doc.category)
    setContent(doc.content)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
      <div className="space-y-3 rounded-2xl border border-[#E6E8EC] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
            Docs / Wiki ({docs.length})
          </h2>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#27272A]"
          >
            <Plus className="h-3 w-3" /> Baru
          </button>
        </div>

        <div className="space-y-1">
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => handleSelectDoc(doc)}
              className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                !isCreating && activeDoc?.id === doc.id
                  ? 'bg-[#F4F5F7] font-semibold text-[#18181B]'
                  : 'text-[#52525B] hover:bg-[#FAFAFB]'
              }`}
            >
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
              <div className="min-w-0">
                <p className="truncate">{doc.title}</p>
                <p className="text-[10px] font-normal text-[#8B919C]">{doc.category}</p>
              </div>
            </button>
          ))}
          {docs.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-[#8B919C]">
              Belum ada dokumen project.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {isCreating ? (
          <form onSubmit={handleSaveNew} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul dokumen (mis: Spec API v2)..."
                className="flex-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-sm font-semibold text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 text-xs text-[#18181B]"
              >
                <option value="PRD">PRD</option>
                <option value="Meeting Notes">Meeting Notes</option>
                <option value="Tech Spec">Tech Spec</option>
                <option value="Retro">Retro</option>
                <option value="General">General</option>
              </select>
            </div>
            <textarea
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis catatan, kebutuhan teknis, atau link referensi..."
              className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3 text-sm leading-relaxed text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded-xl border border-[#E6E8EC] px-3 py-1.5 text-xs text-[#52525B] hover:bg-[#F4F5F7]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                <Save className="h-3.5 w-3.5" /> Simpan Dokumen
              </button>
            </div>
          </form>
        ) : activeDoc ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F4] pb-3">
              <div>
                <span className="inline-flex rounded-full bg-[#EFF6FC] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                  {activeDoc.category}
                </span>
                <h3 className="mt-1 text-base font-semibold text-[#18181B]">{activeDoc.title}</h3>
                <p className="text-[11px] text-[#8B919C]">Oleh {activeDoc.author_name}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(activeDoc.id, {
                      title: title || activeDoc.title,
                      category: category || activeDoc.category,
                      content: content || activeDoc.content,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(activeDoc.id)}
                  className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-1.5 text-[#BE123C] hover:bg-[#FFE4E6]"
                  title="Hapus dokumen"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <textarea
              rows={13}
              value={selectedId === activeDoc.id ? content : activeDoc.content}
              onChange={(e) => {
                if (selectedId !== activeDoc.id) {
                  setSelectedId(activeDoc.id)
                  setTitle(activeDoc.title)
                  setCategory(activeDoc.category)
                }
                setContent(e.target.value)
              }}
              className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-3 text-sm leading-relaxed text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center text-center text-xs text-[#8B919C]">
            <FileText className="mb-2 h-8 w-8 text-[#D5D8DE]" />
            <p>Pilih dokumen di samping atau klik &ldquo;Baru&rdquo; untuk membuat Wiki project.</p>
          </div>
        )}
      </div>
    </div>
  )
}
