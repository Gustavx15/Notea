import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export interface ToastItem {
  id: string
  message: string
  tone?: 'success' | 'error' | 'info'
  actionLabel?: string
  onAction?: () => void
}

interface ToastStackProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? 'info'
        const Icon =
          tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info
        const iconColor =
          tone === 'success'
            ? 'text-[#15803D]'
            : tone === 'error'
              ? 'text-[#BE123C]'
              : 'text-[#0369A1]'
        const borderClass =
          tone === 'error'
            ? 'border-[#FECDD3]'
            : tone === 'success'
              ? 'border-[#BBF7D0]'
              : 'border-[#E6E8EC]'

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-white px-3.5 py-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition ${borderClass}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1 text-xs leading-relaxed text-[#18181B]">
              <p className="font-medium">{toast.message}</p>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.()
                    onDismiss(toast.id)
                  }}
                  className="mt-1.5 inline-flex rounded-lg bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-semibold text-[#18181B] transition hover:bg-[#E6E8EC]"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-0.5 text-[#8B919C] transition hover:bg-[#F4F5F7] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
