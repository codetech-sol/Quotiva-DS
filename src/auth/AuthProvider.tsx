import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { logAudit } from '../services/archive.ts'
import { supabase, supabaseConfigError, type SupabaseConfigError } from '../lib/supabase.ts'

const IDLE_MS = 15 * 60 * 1000

export type AppRole = 'admin' | 'staff'

type MfaStep =
  | { kind: 'none' }
  | { kind: 'enroll'; factorId: string; qr: string; secret: string }
  | { kind: 'challenge'; factorId: string }

type AuthState = {
  ready: boolean
  configError: SupabaseConfigError | null
  session: Session | null
  role: AppRole | null
  mfa: MfaStep
  notice: string
  signOut: () => Promise<void>
  refreshAccess: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [mfa, setMfa] = useState<MfaStep>({ kind: 'none' })
  const [notice, setNotice] = useState('')
  const stepRef = useRef<MfaStep>({ kind: 'none' })
  const chain = useRef(Promise.resolve())
  const sessionRef = useRef<Session | null>(null)

  function setStep(step: MfaStep) {
    stepRef.current = step
    setMfa(step)
  }

  function queueAccess(next: Session | null, force: boolean) {
    const run = chain.current.then(() => assess(next, force))
    chain.current = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  async function assess(next: Session | null, force: boolean) {
    if (!supabase || !next) {
      setStep({ kind: 'none' })
      return
    }
    if (!force && stepRef.current.kind !== 'none') return
    const role = roleOf(next.user)
    if (role !== 'admin') {
      setStep({ kind: 'none' })
      return
    }
    const factors = await supabase.auth.mfa.listFactors()
    const verified = factors.data?.totp.find((factor) => factor.status === 'verified')
    if (!verified) {
      const stale = factors.data?.totp.filter((factor) => factor.status !== 'verified') ?? []
      for (const factor of stale) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id })
      }
      const enrolled = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Quotiva admin' })
      if (enrolled.error || !enrolled.data) {
        setNotice('Multi-factor authentication could not be started. Sign in again.')
        await supabase.auth.signOut()
        return
      }
      setStep({
        kind: 'enroll',
        factorId: enrolled.data.id,
        qr: enrolled.data.totp.qr_code,
        secret: enrolled.data.totp.secret,
      })
      return
    }
    const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (level.data?.currentLevel === 'aal2') {
      setStep({ kind: 'none' })
      return
    }
    setStep({ kind: 'challenge', factorId: verified.id })
  }

  useEffect(() => {
    if (!supabase) {
      setReady(true)
      return
    }
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      sessionRef.current = data.session
      setSession(data.session)
      void queueAccess(data.session, false).finally(() => {
        if (active) setReady(true)
      })
    })
    const { data: subscription } = supabase.auth.onAuthStateChange((event, next) => {
      sessionRef.current = next
      setSession(next)
      window.setTimeout(() => {
        if (event === 'SIGNED_OUT') {
          setStep({ kind: 'none' })
          return
        }
        if (event === 'SIGNED_IN') void logAudit('login', null)
        if (event === 'SIGNED_IN' || event === 'MFA_CHALLENGE_VERIFIED') {
          void queueAccess(next, event === 'MFA_CHALLENGE_VERIFIED')
        }
      }, 0)
    })
    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || roleOf(session?.user ?? null) !== 'admin' || mfa.kind !== 'none') return
    const client = supabase
    let timer = window.setTimeout(() => {
      setNotice('You were signed out after 15 minutes of inactivity.')
      void client.auth.signOut()
    }, IDLE_MS)
    const reset = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        setNotice('You were signed out after 15 minutes of inactivity.')
        void client.auth.signOut()
      }, IDLE_MS)
    }
    const events = ['pointerdown', 'keydown'] as const
    events.forEach((event) => window.addEventListener(event, reset))
    return () => {
      window.clearTimeout(timer)
      events.forEach((event) => window.removeEventListener(event, reset))
    }
  }, [session, mfa.kind])

  const value = useMemo<AuthState>(
    () => ({
      ready,
      configError: supabaseConfigError,
      session,
      role: roleOf(session?.user ?? null),
      mfa,
      notice,
      signOut: async () => {
        setNotice('')
        await supabase?.auth.signOut()
      },
      refreshAccess: () => queueAccess(sessionRef.current, true),
    }),
    [ready, session, mfa, notice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}

export function roleOf(user: User | null): AppRole | null {
  const role = user?.app_metadata?.role
  return role === 'admin' || role === 'staff' ? role : null
}
