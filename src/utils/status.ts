import type { DocRecord, PaymentStatus, Totals } from '../types.ts'
import { addDaysISO, todayISO } from './dates.ts'

export const STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
  overdue: 'Overdue',
  accepted: 'Accepted',
  expired: 'Expired',
}

export function deriveStatus(doc: DocRecord, totals: Totals, today = todayISO()): PaymentStatus {
  if (doc.type === 'receipt') return 'paid'

  const fullyPaid = totals.total > 0 && totals.amountPaid >= totals.total - 0.001

  if (doc.type === 'quotation') {
    if (doc.accepted) return 'accepted'
    if (fullyPaid) return 'paid'
    const validUntil = addDaysISO(doc.issueDate, doc.validityDays)
    if (doc.issueDate && today > validUntil) return 'expired'
    if (totals.amountPaid > 0) return 'partial'
    return 'unpaid'
  }

  if (fullyPaid) return 'paid'
  if (doc.dueDate && today > doc.dueDate && totals.amountPaid < totals.total) return 'overdue'
  if (totals.amountPaid > 0) return 'partial'
  return 'unpaid'
}
