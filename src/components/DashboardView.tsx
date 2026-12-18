import { useMemo } from 'react'
import { DOC_LABEL, DOC_TYPES } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import type { DocType } from '../types.ts'
import { calculate } from '../utils/calculations.ts'
import { formatMoney } from '../utils/money.ts'
import { deriveStatus } from '../utils/status.ts'
import { ResponsiveContainer } from './ResponsiveChart.tsx'

export function DashboardView() {
  const { documents } = useEditor()
  const stats = useMemo(() => {
    const byType = Object.fromEntries(DOC_TYPES.map((type) => [type.id, 0])) as Record<DocType, number>
    let outstanding = 0
    let collected = 0
    for (const doc of documents) {
      const totals = calculate(doc)
      byType[doc.type] += 1
      collected += totals.amountPaid
      if (doc.type !== 'quotation') outstanding += totals.balance
    }
    const unpaid = documents.filter((doc) => {
      const status = deriveStatus(doc, calculate(doc))
      return status === 'unpaid' || status === 'partial' || status === 'overdue'
    }).length
    return { byType, outstanding, collected, unpaid }
  }, [documents])
  const max = Math.max(1, ...DOC_TYPES.map((type) => stats.byType[type.id]))

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-brand-navy dark:text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-brand-slate dark:text-brand-line">Totals from documents stored during this sign-in.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Documents" value={String(documents.length)} />
        <Stat label="Still to collect" value={formatMoney(stats.outstanding)} />
        <Stat label="Collected" value={formatMoney(stats.collected)} />
        <Stat label="Open balances" value={String(stats.unpaid)} />
      </div>
      <section className="card">
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Documents by type</h2>
        <div className="mt-4">
          <ResponsiveContainer>
            {({ width, height }) => {
              const pad = 28
              const gap = 16
              const barWidth = Math.max(24, (width - pad * 2 - gap * (DOC_TYPES.length - 1)) / DOC_TYPES.length)
              const inner = height - 36
              return (
                <svg width={width} height={height} role="img" aria-label="Bar chart of saved documents by type">
                  {DOC_TYPES.map((type, index) => {
                    const count = stats.byType[type.id]
                    const barHeight = Math.max(count > 0 ? 8 : 0, (count / max) * (inner - 8))
                    const x = pad + index * (barWidth + gap)
                    const y = inner - barHeight
                    return (
                      <g key={type.id}>
                        <rect x={x} y={y} width={barWidth} height={barHeight} rx="8" className="fill-brand-primary" />
                        <text x={x + barWidth / 2} y={height - 4} textAnchor="middle" className="fill-brand-slate text-[11px] dark:fill-brand-line">
                          {DOC_LABEL[type.id]}
                        </text>
                        <text x={x + barWidth / 2} y={Math.max(14, y - 6)} textAnchor="middle" className="fill-brand-navy text-[12px] font-semibold dark:fill-white">
                          {count}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              )
            }}
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-slate dark:text-brand-line">{label}</p>
      <p className="mt-2 break-words text-2xl font-semibold text-brand-navy dark:text-white">{value}</p>
    </div>
  )
}
