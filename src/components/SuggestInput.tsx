import { useEffect, useRef, useState } from 'react'

export type Suggestion = {
  id: string
  label: string
  hint?: string
}

export function SuggestInput({
  id,
  value,
  placeholder,
  invalid = false,
  suggestions,
  onChange,
  onPick,
}: {
  id?: string
  value: string
  placeholder?: string
  invalid?: boolean
  suggestions: Suggestion[]
  onChange: (value: string) => void
  onPick: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const visible = open && suggestions.length > 0

  useEffect(() => {
    setActive(0)
  }, [value, suggestions.length])

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    return () => window.removeEventListener('mousedown', onPointer)
  }, [])

  return (
    <div ref={containerRef} className="relative">
      <input
        id={id}
        className={`field ${invalid ? 'field-invalid' : ''}`}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-autocomplete="list"
        aria-expanded={visible}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (!visible) return
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((index) => (index + 1) % suggestions.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => (index - 1 + suggestions.length) % suggestions.length)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            const pick = suggestions[active]
            if (!pick) return
            onPick(pick.id)
            setOpen(false)
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {visible ? (
        <ul role="listbox" className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-brand-line bg-white py-1 shadow-card dark:border-white/10 dark:bg-[#171733]">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === active}
                className={`flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-brand-ice dark:hover:bg-white/10 ${index === active ? 'bg-brand-ice dark:bg-white/10' : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onPick(suggestion.id)
                  setOpen(false)
                }}
              >
                <span className="font-medium text-brand-navy dark:text-white">{suggestion.label}</span>
                {suggestion.hint ? <span className="text-xs text-brand-slate dark:text-brand-line">{suggestion.hint}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
