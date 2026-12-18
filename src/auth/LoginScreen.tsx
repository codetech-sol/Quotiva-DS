import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth, type AppRole } from './AuthProvider.tsx'
import { supabase } from '../lib/supabase.ts'

const GENERIC = 'Invalid email or password.'
const GUARD_KEY = 'quotiva.loginGuard'
const MAX_ATTEMPTS = 5
const LOCK_MS = 60_000

type Guard = { fails: number; lockedUntil: number }

export function LoginScreen() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submitPassword(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const guard = readGuard()
    if (guard.lockedUntil > Date.now()) {
      setError(GENERIC)
      return
    }
    setBusy(true)
    setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setBusy(false)
    if (signInError) {
      const next = noteFailure(guard)
      setError(next.lockedUntil > Date.now() ? GENERIC : GENERIC)
      return
    }
    sessionStorage.removeItem(GUARD_KEY)
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault()
    if (!supabase || auth.mfa.kind === 'none') return
    setBusy(true)
    setError('')
    const factorId = auth.mfa.factorId
    const challenge = await supabase.auth.mfa.challenge({ factorId })
    if (challenge.error || !challenge.data) {
      setBusy(false)
      setError('The verification code could not be checked. Try again.')
      return
    }
    const verified = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code: code.trim(),
    })
    setBusy(false)
    if (verified.error) {
      setError('That verification code is not valid.')
      return
    }
    setCode('')
    await auth.refreshAccess()
  }

  if (auth.mfa.kind !== 'none') {
    const qr = auth.mfa.kind === 'enroll' ? qrSource(auth.mfa.qr) : ''
    return (
      <Shell notice={auth.notice}>
        <form className="card space-y-4" onSubmit={(event) => void submitCode(event)}>
          <h1 className="text-lg font-semibold text-brand-navy dark:text-white">
            {auth.mfa.kind === 'enroll' ? 'Set up an authenticator' : 'Enter your authenticator code'}
          </h1>
          <p className="text-sm text-brand-slate dark:text-brand-line">
            Admin accounts need a time-based code from an authenticator app.
          </p>
          {auth.mfa.kind === 'enroll' ? (
            <div className="space-y-3">
              {qr ? <img src={qr} alt="Authenticator QR code" className="mx-auto h-40 w-40 bg-white p-2" /> : null}
              <p className="break-all text-sm font-medium text-brand-navy dark:text-white">{auth.mfa.secret}</p>
            </div>
          ) : null}
          <label className="label" htmlFor="mfa-code">
            6-digit code
          </label>
          <input
            id="mfa-code"
            className="field"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
          {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Verify
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={() => void auth.signOut()}>
            Sign out
          </button>
        </form>
      </Shell>
    )
  }

  return (
    <Shell notice={auth.notice}>
      <form className="card space-y-4" onSubmit={(event) => void submitPassword(event)}>
        <h1 className="text-lg font-semibold text-brand-navy dark:text-white">Sign in</h1>
        <p className="text-sm text-brand-slate dark:text-brand-line">
          Accounts are created by an administrator. This screen does not accept new registrations.
        </p>
        <div>
          <label className="label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            className="field"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            className="field"
            type="password"
            autoComplete="current-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Sign in
        </button>
      </form>
    </Shell>
  )
}

export function SetupScreen() {
  const auth = useAuth()
  const message =
    auth.configError === 'not-anon'
      ? 'The configured key is not the anon key. Remove any service role key from the frontend environment.'
      : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart the dev server.'
  return (
    <Shell notice="">
      <section className="card space-y-3">
        <h1 className="text-lg font-semibold text-brand-navy dark:text-white">Connect Supabase</h1>
        <p className="text-sm text-brand-slate dark:text-brand-line">{message}</p>
      </section>
    </Shell>
  )
}

export function LoadingScreen() {
  return (
    <Shell notice="">
      <p className="card flex items-center gap-2 text-sm text-brand-slate dark:text-brand-line">
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking your session…
      </p>
    </Shell>
  )
}

export function roleLabel(role: AppRole | null): string {
  if (role === 'admin') return 'Admin'
  if (role === 'staff') return 'Staff'
  return 'No role'
}

function Shell({ children, notice }: { children: React.ReactNode; notice: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-brand-ice via-white to-brand-ice px-4 py-[max(1rem,env(safe-area-inset-top))] dark:from-brand-midnight dark:via-[#0c0c24] dark:to-black">
      <div className="w-full max-w-md space-y-3">
        <p className="text-center text-sm font-semibold text-brand-navy dark:text-white">Quotiva by CodeTech Digital Solutions</p>
        {notice ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{notice}</p> : null}
        {children}
      </div>
    </div>
  )
}

function readGuard(): Guard {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(GUARD_KEY) || '') as Partial<Guard>
    return {
      fails: typeof parsed.fails === 'number' ? parsed.fails : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    }
  } catch {
    return { fails: 0, lockedUntil: 0 }
  }
}

function noteFailure(current: Guard): Guard {
  const fails = current.lockedUntil > Date.now() ? current.fails : current.fails + 1
  const next = {
    fails,
    lockedUntil: fails >= MAX_ATTEMPTS ? Date.now() + LOCK_MS : 0,
  }
  if (next.lockedUntil) next.fails = 0
  sessionStorage.setItem(GUARD_KEY, JSON.stringify(next))
  return next
}

function qrSource(value: string): string {
  if (value.startsWith('data:image/')) return value
  if (value.trim().startsWith('<svg')) return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`
  return ''
}
