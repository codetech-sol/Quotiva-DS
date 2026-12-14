import { company } from '../config/company.ts'
import { DOC_LABEL } from '../config/defaults.ts'
import type { DocRecord, PaymentStatus, Totals } from '../types.ts'
import { addDaysISO, formatDisplayDate } from './dates.ts'
import { formatMoney } from './money.ts'
import { STATUS_LABEL } from './status.ts'

export function documentSummary(doc: DocRecord, totals: Totals, status: PaymentStatus): string {
  const lines = [
    company.name,
    company.tagline,
    '',
    `${DOC_LABEL[doc.type]} ${doc.number.trim().toUpperCase()}`,
    `Date: ${formatDisplayDate(doc.issueDate)}`,
  ]
  if (doc.type === 'invoice') lines.push(`Due: ${formatDisplayDate(doc.dueDate)}`)
  if (doc.type === 'quotation') lines.push(`Valid until: ${formatDisplayDate(addDaysISO(doc.issueDate, doc.validityDays))}`)
  lines.push(
    `Customer: ${doc.customer.name.trim() || '—'}`,
    `Status: ${STATUS_LABEL[status]}`,
    '',
    `Total: ${formatMoney(totals.total)}`,
    `Amount paid: ${formatMoney(totals.amountPaid)}`,
    `Balance due: ${formatMoney(totals.balance)}`,
    '',
    'Thank you for your business.',
    company.phones.join(' · '),
    company.email,
  )
  return lines.join('\n')
}

export function shareSubject(doc: DocRecord): string {
  return `${DOC_LABEL[doc.type]} ${doc.number.trim().toUpperCase()} from ${company.name}`
}

export function whatsAppUrl(phone: string, message: string): string {
  const text = encodeURIComponent(message)
  const digits = normalizePhone(phone)
  if (!digits) return `https://wa.me/?text=${text}`
  return `https://wa.me/${digits}?text=${text}`
}

export function mailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function pdfFilename(number: string): string {
  const safe = number.trim().toUpperCase().replace(/[^\w.-]+/g, '-')
  return `CodeTech-${safe || 'document'}.pdf`
}

function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0') && digits.length === 10) digits = `260${digits.slice(1)}`
  else if (digits.length === 9) digits = `260${digits}`
  return digits
}
