import type { DiscountMode, DocRecord, LineItem, Totals } from '../types.ts'
import { round2 } from './money.ts'

export function lineGross(item: LineItem): number {
  return round2(Math.max(0, item.qty) * Math.max(0, item.unitPrice))
}

export function lineDiscount(item: LineItem): number {
  return round2(Math.min(Math.max(0, item.discount), lineGross(item)))
}

export function lineAmount(item: LineItem): number {
  return round2(lineGross(item) - lineDiscount(item))
}

export function documentDiscount(subtotal: number, mode: DiscountMode, value: number): number {
  if (mode === 'percent') {
    const percent = Math.min(Math.max(value, 0), 100)
    return round2((subtotal * percent) / 100)
  }
  return round2(Math.min(Math.max(value, 0), subtotal))
}

export function calculate(doc: Pick<DocRecord, 'items' | 'discountMode' | 'discountValue' | 'vatEnabled' | 'vatRate' | 'payments'>): Totals {
  const subtotal = round2(doc.items.reduce((sum, item) => sum + lineAmount(item), 0))
  const discount = documentDiscount(subtotal, doc.discountMode, doc.discountValue)
  const taxable = round2(subtotal - discount)
  const rate = doc.vatEnabled ? Math.min(Math.max(doc.vatRate, 0), 100) : 0
  const vat = round2((taxable * rate) / 100)
  const total = round2(taxable + vat)
  const amountPaid = round2(doc.payments.reduce((sum, payment) => sum + Math.max(0, payment.amount), 0))
  const balance = round2(Math.max(total - amountPaid, 0))
  return { subtotal, discount, taxable, vat, total, amountPaid, balance }
}
