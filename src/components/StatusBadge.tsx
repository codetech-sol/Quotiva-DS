import { STATUS_LABEL } from '../utils/status.ts'
import type { PaymentStatus } from '../types.ts'

const tones: Record<PaymentStatus, string> = {
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  partial: 'bg-amber-50 text-amber-800 ring-amber-200',
  unpaid: 'bg-white text-brand-slate ring-brand-line',
  overdue: 'bg-red-50 text-red-700 ring-red-200',
  accepted: 'bg-sky-50 text-brand-teal ring-brand-line',
  expired: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
}

export function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tones[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}
