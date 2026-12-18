import { useEffect, useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> & {
  invalid?: boolean
  value?: number | string
}

function shownValue(value: number | string | undefined): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'number') return value === 0 ? '' : String(value)
  return value === '0' ? '' : value
}

export function NumberField({ className = '', invalid = false, value, onChange, onFocus, onBlur, ...props }: Props) {
  const [text, setText] = useState(() => shownValue(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (focused) return
    setText(shownValue(value))
  }, [focused, value])

  return (
    <input
      inputMode="decimal"
      {...props}
      type="number"
      step={props.step ?? 'any'}
      placeholder={props.placeholder ?? '0'}
      value={text}
      onFocus={(event) => {
        setFocused(true)
        onFocus?.(event)
      }}
      onChange={(event) => {
        setText(event.currentTarget.value)
        onChange?.(event)
      }}
      onBlur={(event) => {
        setFocused(false)
        if (event.currentTarget.value.trim() === '') setText('')
        onBlur?.(event)
      }}
      onWheel={(event) => event.currentTarget.blur()}
      aria-invalid={invalid || undefined}
      className={`field ${invalid ? 'field-invalid' : ''} ${className}`}
    />
  )
}
