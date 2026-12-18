import { useEffect } from 'react'
import type { ReactNode } from 'react'

type Action = {
  label: string
  tone: 'primary' | 'secondary' | 'danger'
  onClick: () => void
}

export function Modal({
  title,
  children,
  actions,
  onClose,
}: {
  title: string
  children: ReactNode
  actions: Action[]
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-brand-midnight/50 p-0 md:items-center md:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="card w-full max-w-md rounded-b-none rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))] shadow-card md:rounded-xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="modal-title" className="text-lg font-semibold text-brand-navy dark:text-white">
          {title}
        </h2>
        <div className="mt-2 text-sm leading-6 text-brand-slate dark:text-brand-line">{children}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.tone === 'primary' ? 'btn btn-primary' : action.tone === 'danger' ? 'btn btn-danger' : 'btn btn-secondary'}
              onClick={action.onClick}
              autoFocus={action.tone === 'secondary'}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
