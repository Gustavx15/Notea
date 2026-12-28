import { useState, type FormEvent } from 'react'
import { ArrowRight, Loader2, Lock, Mail, User } from 'lucide-react'
import { apiRequest, setStoredToken } from '../lib/api'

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
    <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7] px-4 py-10 text-[#18181B]">
      <div className="w-full max-w-[420px] space-y-4">
        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-10 w-10 grid-cols-2 gap-1 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-2">
              <span className="rounded-[3px] bg-[#18181B]" />
              <span className="rounded-[3px] bg-[#93C5FD]" />
              <span className="rounded-[3px] bg-[#FDBA74]" />
              <span className="rounded-[3px] bg-[#86EFAC]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#18181B]">Notea</h1>
              <p className="text-xs text-[#6B7280]">
                Workspace &amp; Kanban kolaboratif
              </p>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-[#F4F5F7] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className={`rounded-lg py-1.5 text-xs font-medium transition ${
                mode === 'login'
                  ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[#6B7280] hover:text-[#18181B]'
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
                  ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[#6B7280] hover:text-[#18181B]'
              }`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#3F3F46]">Nama Lengkap</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Raka Pratama"
                    className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] py-2.5 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:border-[#18181B] focus:bg-white focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#3F3F46]">Email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] py-2.5 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:border-[#18181B] focus:bg-white focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#3F3F46]">Password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  required
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] py-2.5 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:border-[#18181B] focus:bg-white focus:outline-none"
                />
              </div>
            </label>

            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#3F3F46]">Konfirmasi Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Ulangi password"
                    className="w-full rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] py-2.5 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:border-[#18181B] focus:bg-white focus:outline-none"
                  />
                </div>
              </label>
            )}

            {error && (
              <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] py-2.5 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60"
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

        <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-[#E6E8EC] bg-white px-5 py-3.5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:text-left">
          <p className="text-[11px] text-[#6B7280]">
            Demo: <code className="rounded bg-[#F4F5F7] px-1.5 py-0.5 font-mono text-[#18181B]">raka@notea.app</code> /{' '}
            <code className="rounded bg-[#F4F5F7] px-1.5 py-0.5 font-mono text-[#18181B]">password</code>
          </p>
          <button
            type="button"
            onClick={onUseDemo}
            className="text-xs font-medium text-[#18181B] underline-offset-4 transition hover:underline"
          >
            Preview lokal
          </button>
        </div>
      </div>
    </div>
  )
}
