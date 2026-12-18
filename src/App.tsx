import { AuthProvider, useAuth } from './auth/AuthProvider.tsx'
import { LoadingScreen, LoginScreen, SetupScreen } from './auth/LoginScreen.tsx'
import { EditorContext } from './editor-context.ts'
import { useEditorState } from './hooks/useEditor.ts'
import { Shell } from './components/Shell.tsx'

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}

function Gate() {
  const auth = useAuth()
  if (!auth.ready) return <LoadingScreen />
  if (auth.configError) return <SetupScreen />
  if (!auth.session || auth.mfa.kind !== 'none') return <LoginScreen />
  if (!auth.role) {
    return (
      <section className="flex min-h-dvh items-center justify-center bg-brand-ice px-4 dark:bg-brand-midnight">
        <div className="card w-full max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-brand-navy dark:text-white">No role on this account</h1>
          <p className="text-sm text-brand-slate dark:text-brand-line">
            An administrator must set app_metadata.role to admin or staff before this account can be used.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => void auth.signOut()}>
            Sign out
          </button>
        </div>
      </section>
    )
  }
  return <EditorApp />
}

function EditorApp() {
  const editor = useEditorState()
  return (
    <EditorContext.Provider value={editor}>
      <Shell />
    </EditorContext.Provider>
  )
}
