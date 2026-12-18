import { MoreVertical } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DOC_LABEL, DOC_TYPES } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import type { DocType } from '../types.ts'
import { calculate } from '../utils/calculations.ts'
import { formatDisplayDate } from '../utils/dates.ts'
import { formatMoney } from '../utils/money.ts'
import { deriveStatus } from '../utils/status.ts'
import { StatusBadge } from './StatusBadge.tsx'

type Filter = 'all' | DocType

export function HistoryView({ onOpen }: { onOpen: () => void }) {
  const { documents, openSaved } = useEditor()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [menuId, setMenuId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuId) return
    const close = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuId(null)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [menuId])

  const rows = [...documents]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((doc) => (filter === 'all' ? true : doc.type === filter))
    .filter((doc) => {
      const haystack = `${doc.number} ${doc.customer.name} ${doc.customer.phone}`.toLowerCase()
      return haystack.includes(query.trim().toLowerCase())
    })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-brand-navy dark:text-white">History</h1>
        <p className="mt-1 text-sm text-brand-slate dark:text-brand-line">
          Documents stored during this sign-in. They remain in this list until you refresh or sign out. Admins can retrieve every document from Storage.
        </p>
      </div>
      <input
        className="field"
        type="search"
        inputMode="search"
        placeholder="Search number, customer, or phone"
        aria-label="Search documents"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter documents">
        <FilterChip label="All" pressed={filter === 'all'} onClick={() => setFilter('all')} />
        {DOC_TYPES.map((type) => (
          <FilterChip key={type.id} label={type.label} pressed={filter === type.id} onClick={() => setFilter(type.id)} />
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="card text-sm text-brand-slate dark:text-brand-line">No documents match this search.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((doc) => {
            const totals = calculate(doc)
            const status = deriveStatus(doc, totals)
            return (
              <li key={doc.id} className="card relative">
                <button type="button" className="block w-full min-w-0 pr-12 text-left" onClick={() => { openSaved(doc.id); onOpen() }}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-brand-navy dark:text-white">
                      {DOC_LABEL[doc.type]} {doc.number}
                    </span>
                    <StatusBadge status={status} />
                  </span>
                  <span className="mt-1 block truncate text-sm text-brand-slate dark:text-brand-line">
                    {doc.customer.name.trim() || 'No customer'}
                  </span>
                  <span className="mt-2 flex items-center justify-between gap-3 text-sm">
                    <span className="text-brand-slate dark:text-brand-line">{formatDisplayDate(doc.issueDate)}</span>
                    <span className="font-semibold text-brand-midnight dark:text-white">{formatMoney(totals.total)}</span>
                  </span>
                </button>
                <div className="absolute right-2 top-2" ref={menuId === doc.id ? menuRef : undefined}>
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label={`Actions for ${doc.number}`}
                    aria-expanded={menuId === doc.id}
                    onClick={() => setMenuId((current) => (current === doc.id ? null : doc.id))}
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {menuId === doc.id ? (
                    <div className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-brand-line bg-white p-1 shadow-card dark:border-white/10 dark:bg-[#171733]">
                      <button
                        type="button"
                        className="min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold text-brand-navy hover:bg-brand-ice dark:text-white dark:hover:bg-white/10"
                        onClick={() => {
                          setMenuId(null)
                          openSaved(doc.id)
                          onOpen()
                        }}
                      >
                        Open
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function FilterChip({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={pressed}
      className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${pressed ? 'bg-brand-navy text-white' : 'bg-white text-brand-navy ring-1 ring-brand-line dark:bg-white/5 dark:text-white dark:ring-white/10'}`}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
