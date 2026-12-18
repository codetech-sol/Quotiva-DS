import { useEditor } from '../editor-context.ts'

const toneClass = {
  success: 'border-emerald-200 bg-white text-brand-midnight dark:border-emerald-400/30 dark:bg-[#14281f] dark:text-emerald-50',
  error: 'border-red-200 bg-white text-red-800 dark:border-red-400/30 dark:bg-[#2a1518] dark:text-red-100',
  info: 'border-brand-line bg-white text-brand-navy dark:border-white/10 dark:bg-[#141432] dark:text-white',
}

export function Toasts() {
  const { toasts, dismissToast } = useEditor()
  if (toasts.length === 0) return null
  return (
    <div className="no-print pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 md:inset-x-auto md:bottom-auto md:right-4 md:top-4 md:w-[min(100%-2rem,22rem)]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-3 py-3 text-sm shadow-card ${toneClass[toast.tone]}`}
        >
          <p>{toast.message}</p>
          <button type="button" className="shrink-0 text-xs font-semibold opacity-70 hover:opacity-100" onClick={() => dismissToast(toast.id)}>
            Close
          </button>
        </div>
      ))}
    </div>
  )
}
