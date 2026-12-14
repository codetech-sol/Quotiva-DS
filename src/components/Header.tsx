import { Moon, Sun } from 'lucide-react'
import { company } from '../config/company.ts'
import { DOC_LABEL } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import { Logo } from './Logo.tsx'

export function Header() {
  const { doc, documents, dirty, dark, toggleDark, mobilePane, setMobilePane } = useEditor()
  const saved = documents.some((item) => item.id === doc.id)
  return (
    <header className="no-print bg-gradient-to-r from-brand-navy via-[#0A4FBE] to-brand-primary text-white shadow-lg">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 xl:px-6">
        <Logo className="h-12 w-auto max-w-[40vw] object-contain object-left sm:h-14 sm:max-w-[220px]" />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold tracking-tight sm:text-lg">{company.appName}</p>
          <p className="truncate text-[11px] text-white/75 sm:text-xs">by {company.appBy}</p>
        </div>
        <p className="hidden min-w-0 flex-1 truncate text-sm text-white/80 lg:block">{company.tagline}</p>
        <div className="min-w-0 flex-1 lg:hidden" />
        <p className="hidden text-sm text-white/85 lg:block">
          {DOC_LABEL[doc.type]} {doc.number.trim().toUpperCase()}
        </p>
        {dirty ? (
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">Unsaved</span>
        ) : saved ? (
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">Saved</span>
        ) : null}
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25"
          onClick={toggleDark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={dark}
        >
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </div>
      <div className="flex gap-2 px-4 pb-3 xl:hidden">
        <button
          type="button"
          aria-pressed={mobilePane === 'edit'}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${mobilePane === 'edit' ? 'bg-white text-brand-navy' : 'bg-white/15 text-white'}`}
          onClick={() => setMobilePane('edit')}
        >
          Edit
        </button>
        <button
          type="button"
          aria-pressed={mobilePane === 'preview'}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${mobilePane === 'preview' ? 'bg-white text-brand-navy' : 'bg-white/15 text-white'}`}
          onClick={() => setMobilePane('preview')}
        >
          Preview
        </button>
      </div>
    </header>
  )
}
