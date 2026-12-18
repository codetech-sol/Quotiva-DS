import { Archive, FilePlus2, LayoutDashboard, ReceiptText, Settings } from 'lucide-react'
import type { AppScreen } from './navigation.ts'

const items: { id: AppScreen; label: string; icon: typeof FilePlus2 }[] = [
  { id: 'create', label: 'Create', icon: FilePlus2 },
  { id: 'history', label: 'History', icon: ReceiptText },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'storage', label: 'Storage', icon: Archive },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function SideNav({ screen, onSelect, showStorage }: { screen: AppScreen; onSelect: (screen: AppScreen) => void; showStorage: boolean }) {
  const visible = items.filter((item) => item.id !== 'storage' || showStorage)
  return (
    <nav className="flex h-full flex-col gap-1 p-3" aria-label="Primary">
      <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-brand-slate dark:text-brand-line">Quotiva</p>
      {visible.map((item) => {
        const Icon = item.icon
        const active = screen === item.id
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold ${active ? 'bg-brand-navy text-white' : 'text-brand-navy hover:bg-brand-ice dark:text-white dark:hover:bg-white/10'}`}
            onClick={() => onSelect(item.id)}
          >
            <Icon className="h-5 w-5 shrink-0" />
            {item.label}
          </button>
        )
      })}
    </nav>
  )
}

export function TabBar({ screen, onSelect, showStorage }: { screen: AppScreen; onSelect: (screen: AppScreen) => void; showStorage: boolean }) {
  const visible = items.filter((item) => item.id !== 'storage' || showStorage)
  return (
    <nav
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-brand-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-white/10 dark:bg-[#101028]/95 md:hidden"
      aria-label="Primary"
    >
      <div className={visible.length > 4 ? 'grid grid-cols-5' : 'grid grid-cols-4'}>
        {visible.map((item) => {
          const Icon = item.icon
          const active = screen === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-brand-primary' : 'text-brand-slate dark:text-brand-line'}`}
              onClick={() => onSelect(item.id)}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
