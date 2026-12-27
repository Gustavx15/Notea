import { Download, FileText, Image as ImageIcon, Trash2 } from 'lucide-react'
import type { ProjectAttachment } from '../types'

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function FileHubPanel({
  files,
  onDownload,
  onDelete,
  onOpenTask,
}: {
  files: ProjectAttachment[]
  onDownload: (file: ProjectAttachment) => void
  onDelete: (id: number) => void
  onOpenTask: (taskId: string) => void
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">File Hub Project ({files.length})</h2>
        <span className="text-xs text-slate-400">Semua lampiran di project ini</span>
      </div>

      {files.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-14 text-center text-xs text-slate-500">
          Belum ada lampiran file di project ini. Unggah file melalui detail task.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {files.map((f) => {
            const isImg = (f.mime_type || '').startsWith('image/')
            return (
              <div key={f.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-indigo-300">
                    {isImg ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{f.file_name}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatBytes(f.file_size)} • {f.uploaded_by}
                    </p>
                    {f.task_id && (
                      <button
                        type="button"
                        onClick={() => onOpenTask(String(f.task_id))}
                        className="mt-1 font-mono text-[11px] text-indigo-400 hover:underline"
                      >
                        {f.task_key} — {f.task_title}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 border-t border-slate-800/80 pt-2">
                  <button
                    type="button"
                    onClick={() => onDownload(f)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Unduh
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(f.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}