import { roleLabel } from '../auth/LoginScreen.tsx'
import { useAuth } from '../auth/AuthProvider.tsx'
import { company } from '../config/company.ts'
import { useEditor } from '../editor-context.ts'
import type { ThemeMode } from '../hooks/useEditor.ts'

const modes: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

export function SettingsView() {
  const { themeMode, setThemeMode } = useEditor()
  const auth = useAuth()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-brand-navy dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-brand-slate dark:text-brand-line">Quotiva by CodeTech Digital Solutions</p>
      </div>
      <section className="card space-y-3">
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Appearance</h2>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Color theme">
          {modes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={themeMode === mode.id}
              className={`min-h-11 rounded-xl px-2 text-sm font-semibold ${themeMode === mode.id ? 'bg-brand-navy text-white' : 'bg-brand-ice text-brand-navy dark:bg-white/10 dark:text-white'}`}
              onClick={() => setThemeMode(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <p className="text-xs leading-5 text-brand-slate dark:text-brand-line">System follows this device’s light or dark setting.</p>
      </section>
      <section className="card space-y-2 text-sm">
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Business</h2>
        <p className="font-medium text-brand-midnight dark:text-white">{company.name}</p>
        <p className="text-brand-slate dark:text-brand-line">{company.phones.join(' · ')}</p>
        <p className="break-all text-brand-slate dark:text-brand-line">{company.email}</p>
        <p className="text-brand-slate dark:text-brand-line">
          {company.bank.name} · {company.bank.accountNumber}
        </p>
      </section>
      <section className="card space-y-3 text-sm">
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Account</h2>
        <p className="break-all text-brand-slate dark:text-brand-line">{auth.session?.user.email}</p>
        <p className="font-medium text-brand-midnight dark:text-white">{roleLabel(auth.role)}</p>
        {auth.role === 'admin' ? <p className="text-brand-slate dark:text-brand-line">Admin sessions end after 15 minutes without activity.</p> : null}
        <button type="button" className="btn btn-secondary" onClick={() => void auth.signOut()}>
          Sign out
        </button>
      </section>
      <section className="card text-sm leading-6 text-brand-slate dark:text-brand-line">
        Add Quotiva to your home screen from the browser menu. Saved documents stay in Supabase, not only on this phone.
      </section>
    </div>
  )
}
