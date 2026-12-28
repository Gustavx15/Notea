import { useState, type FormEvent } from 'react'
import { ArrowRight, Loader2, Lock, Mail, User } from 'lucide-react'
import { apiRequest, setStoredToken } from '../lib/api'
import { NoteaLogo } from './NoteaLogo'

export interface AuthUser {
  id: number
  name: string
  email: string
  avatar_url?: string | null
  is_super_admin?: boolean
}

interface AuthResponse {
  user: AuthUser
  token: string
}

interface AuthViewProps {
  onSuccess: (user: AuthUser) => void
  onUseDemo: () => void
}

export function AuthView({ onSuccess, onUseDemo }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('raka@notea.app')
  const [password, setPassword] = useState('password')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, password_confirmation: passwordConfirm }

      const res = await apiRequest<AuthResponse>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      })

      setStoredToken(res.token)
      onSuccess(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal terhubung ke server API.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0A0A0D] px-4 py-10 text-[#F4F4F6]">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#4F6DF5]/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#9333EA]/15 blur-[120px]" />

      <div className="notea-fade-up relative z-10 w-full max-w-[420px] space-y-4">
        <div className="rounded-3xl border border-white/[0.08] bg-[#141418]/90 p-7 shadow-[0_24px_64px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <NoteaLogo className="h-10 w-10" />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">Notea</h1>
              <p className="text-xs text-[#9A9AA6]">
                Workspace &amp; Kanban kolaboratif
              </p>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-[#0E0E12] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className={`rounded-lg py-1.5 text-xs font-medium transition ${
                mode === 'login'
                  ? 'bg-[#1F1F28] text-white shadow-sm'
                  : 'text-[#9A9AA6] hover:text-white'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError(null)
              }}
              className={`rounded-lg py-1.5 text-xs font-medium transition ${
                mode === 'register'
                  ? 'bg-[#1F1F28] text-white shadow-sm'
                  : 'text-[#9A9AA6] hover:text-white'
              }`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DC]">Nama Lengkap</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6B76]" />
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Raka Pratama"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0E0E12] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#6B6B76] focus:border-[#4F6DF5] focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DC]">Email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6B76]" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0E0E12] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#6B6B76] focus:border-[#4F6DF5] focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DC]">Password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6B76]" />
                <input
                  required
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0E0E12] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#6B6B76] focus:border-[#4F6DF5] focus:outline-none"
                />
              </div>
            </label>

            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DC]">Konfirmasi Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6B76]" />
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Ulangi password"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0E0E12] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#6B6B76] focus:border-[#4F6DF5] focus:outline-none"
                  />
                </div>
              </label>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4F6DF5] py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(79,109,245,0.65)] transition hover:bg-[#607CFF] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === 'login' ? 'Masuk ke Workspace' : 'Buat Akun'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#141418]/80 px-5 py-3.5 text-center backdrop-blur-md sm:flex-row sm:text-left">
          <p className="text-[11px] text-[#9A9AA6]">
            Demo: <code className="rounded bg-[#1E1E26] px-1.5 py-0.5 font-mono text-white">raka@notea.app</code> /{' '}
            <code className="rounded bg-[#1E1E26] px-1.5 py-0.5 font-mono text-white">password</code>
          </p>
          <button
            type="button"
            onClick={onUseDemo}
            className="text-xs font-semibold text-[#7A94FF] underline-offset-4 transition hover:text-white hover:underline"
          >
            Preview lokal
          </button>
        </div>
      </div>
    </div>
  )
}
