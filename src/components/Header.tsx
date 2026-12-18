import { Eye, Menu, Moon, Sun } from 'lucide-react'
import { DOC_LABEL, DOC_TYPES } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import { displayNumber } from '../utils/document.ts'
import type { AppScreen } from './navigation.ts'
import { Logo } from './Logo.tsx'

const screenTitle: Record<AppScreen, string> = {
  create: 'Create',
  history: 'History',
  dashboard: 'Dashboard',
  settings: 'Settings',
  storage: 'Storage',
}

export function Header({
  screen,
  onPreview,
  onMenu,
}: {
  screen: AppScreen
  onPreview: () => void
  onMenu: () => void
}) {
  const { doc, documents, dirty, dark, toggleDark, setType } = useEditor()
  const saved = documents.some((item) => item.id === doc.id)
  return (
    <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-brand-navy via-[#0A4FBE] to-brand-primary pt-[env(safe-area-inset-top)] text-white shadow-lg">
      <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-3 py-2 lg:px-6">
        <button type="button" className="btn-ghost hidden text-white hover:bg-white/15 hover:text-white md:inline-flex lg:hidden" aria-label="Open menu" onClick={onMenu}>
          <Menu className="h-5 w-5" />
        </button>
        <Logo className="h-10 w-auto max-w-[4.5rem] object-contain object-left sm:h-12 sm:max-w-[180px]" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold sm:text-base">Quotiva DS</p>
          <p className="truncate text-xs text-white/75">
            {screen === 'create' ? `${DOC_LABEL[doc.type]} ${displayNumber(doc.number)}` : screenTitle[screen]}
          </p>
        </div>
        {screen === 'create' ? (
          dirty ? (
            <span className="hidden rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold sm:inline">Unsaved</span>
          ) : saved ? (
            <span className="hidden rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold sm:inline">Saved</span>
          ) : null
        ) : null}
        {screen === 'create' ? (
          <button type="button" className="btn-ghost text-white hover:bg-white/15 hover:text-white lg:hidden" aria-label="Preview document" onClick={onPreview}>
            <Eye className="h-5 w-5" />
          </button>
        ) : null}
        <button
          type="button"
          className="btn-ghost text-white hover:bg-white/15 hover:text-white"
          onClick={toggleDark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={dark}
        >
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </div>
      {screen === 'create' ? (
        <div className="mx-auto grid max-w-[1440px] grid-cols-3 gap-1 px-3 pb-2 lg:hidden">
          {DOC_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              aria-pressed={doc.type === type.id}
              disabled={doc.persisted}
              onClick={() => setType(type.id)}
              className={`min-h-11 rounded-xl px-1 text-sm font-semibold ${doc.type === type.id ? 'bg-white text-brand-navy' : 'bg-white/15 text-white'}`}
            >
              {type.label}
            </button>
          ))}
        </div>
      ) : null}
    </header>
  )
}
