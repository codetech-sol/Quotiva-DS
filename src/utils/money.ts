import { company } from '../config/company.ts'

const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatMoney(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0
  const formatted = moneyFormatter.format(Math.abs(round2(value)))
  return `${value < 0 ? '-' : ''}${company.currency.symbol}${formatted}`
}

export function formatQty(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)
}
