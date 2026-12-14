import type { InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  invalid?: boolean
}

export function NumberField({ className = '', invalid = false, ...props }: Props) {
  return (
    <input
      inputMode="decimal"
      {...props}
      type="number"
      step={props.step ?? 'any'}
      onWheel={(event) => event.currentTarget.blur()}
      aria-invalid={invalid || undefined}
      className={`field ${invalid ? 'field-invalid' : ''} ${className}`}
    />
  )
}
