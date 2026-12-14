import { useState } from 'react'
import { company } from '../config/company.ts'

export function Logo({ className = 'h-12 w-auto max-w-[220px] object-contain object-left' }: { className?: string }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-sm font-bold tracking-wide text-brand-navy" aria-hidden>
        CT
      </div>
    )
  }

  return (
    <div className="shrink-0 rounded-xl bg-white px-2 py-1">
      <img src={company.logo} alt={company.name} className={className} onError={() => setFailed(true)} />
    </div>
  )
}

export function Tagline({ textClassName, imageClassName }: { textClassName: string; imageClassName: string }) {
  const [state, setState] = useState<'pending' | 'ok' | 'missing'>('pending')
  return (
    <>
      {state !== 'ok' ? <p className={textClassName}>{company.tagline}</p> : null}
      {state !== 'missing' ? (
        <img
          src={company.logoTagline}
          alt=""
          className={state === 'ok' ? imageClassName : 'hidden'}
          onLoad={() => setState('ok')}
          onError={() => setState('missing')}
        />
      ) : null}
    </>
  )
}
