import { company } from './company.ts'
import type { DocType, PaymentMethod, Settings, TextTemplate } from '../types.ts'

export const DEFAULT_DUE_DAYS = 14
export const DEFAULT_VALIDITY_DAYS = 14
export const DEFAULT_PAYMENT_METHOD: PaymentMethod = 'bank'

export const DOC_TYPES: { id: DocType; label: string }[] = [
  { id: 'receipt', label: 'Receipt' },
  { id: 'quotation', label: 'Quotation' },
  { id: 'invoice', label: 'Invoice' },
]

export const DOC_LABEL: Record<DocType, string> = {
  receipt: 'Receipt',
  quotation: 'Quotation',
  invoice: 'Invoice',
}

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'bank', label: 'Bank transfer' },
  { id: 'card', label: 'Card' },
]

export const UNITS = ['pcs', 'hrs', 'days', 'job', 'month', 'licence', 'set', 'service']

export const defaultTerms: Record<DocType, string> = {
  invoice:
    'Payment is due on or before the due date. Please use the invoice number as your payment reference. Goods and services remain the property of CodeTech Digital Solutions until payment is received in full.',
  quotation:
    'This quotation is valid for the period shown above and is priced in Zambian Kwacha. Work starts after written acceptance. Prices may be revised after the validity date.',
  receipt: 'This receipt confirms that payment was received. Please keep it for your records.',
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((item) => item.id === method)?.label ?? method
}

const MOBILE_MONEY_LINE = /^(?:airtel money|mtn mobile money|zamtel(?: mobile money)?)\s*:/i

function bankLines(): string[] {
  const { bank } = company
  return [
    `Account name: ${bank.accountName}`,
    `Bank: ${bank.name}`,
    `Account number: ${bank.accountNumber}`,
    `Branch: ${bank.branch}`,
    `Branch code: ${bank.branchCode}`,
    `City / Country: ${bank.city}`,
  ]
}

/** Earlier built-in payment text, replaced with the bank account. */
const PREVIOUS_PAYMENT_DETAILS = [
  [
    `Airtel Money: ${company.phones[0]}`,
    `MTN Mobile Money: ${company.phones[1]}`,
    `Account name: ${company.name}`,
    `Send proof of payment to ${company.email}`,
  ].join('\n'),
  [
    `Airtel Money: ${company.phones[0]}`,
    `MTN Mobile Money: ${company.phones[1]}`,
    '',
    ...bankLines(),
    '',
    `Send proof of payment to ${company.email}`,
  ].join('\n'),
]

export function buildPaymentDetails(): string {
  return [...bankLines(), '', `Send proof of payment to ${company.email}`].join('\n')
}

function withoutMobileMoney(text: string): string {
  return text
    .split('\n')
    .filter((line) => !MOBILE_MONEY_LINE.test(line.trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function resolvePaymentDetails(stored: unknown): string {
  const next = buildPaymentDetails()
  if (typeof stored !== 'string') return next
  const normalized = stored.replace(/\r\n/g, '\n').trim()
  if (!normalized || PREVIOUS_PAYMENT_DETAILS.includes(normalized)) return next
  const stripped = withoutMobileMoney(normalized)
  if (!stripped || PREVIOUS_PAYMENT_DETAILS.some((previous) => withoutMobileMoney(previous) === stripped)) return next
  return stripped
}

export function createDefaultSettings(): Settings {
  return {
    prefixes: { invoice: 'INV', quotation: 'QUO', receipt: 'REC' },
    counters: { invoice: 1, quotation: 1, receipt: 1 },
    usedNumbers: [],
    vatRate: company.defaultVatRate,
    paymentDetails: buildPaymentDetails(),
    defaultTerms: { ...defaultTerms },
    accentColor: '#0B6CF0',
    pinHash: null,
  }
}

export const builtInTemplates: TextTemplate[] = [
  {
    id: 'builtin-thanks',
    kind: 'notes',
    name: 'Thank you',
    body: 'Thank you for choosing CodeTech Digital Solutions. We appreciate your business.',
  },
  {
    id: 'builtin-support',
    kind: 'notes',
    name: 'Support window',
    body: 'Support is included for 14 days after delivery unless a different period is agreed in writing.',
  },
  {
    id: 'builtin-terms-invoice',
    kind: 'terms',
    name: 'Standard invoice terms',
    body: defaultTerms.invoice,
  },
  {
    id: 'builtin-terms-quotation',
    kind: 'terms',
    name: 'Standard quotation terms',
    body: defaultTerms.quotation,
  },
  {
    id: 'builtin-terms-receipt',
    kind: 'terms',
    name: 'Standard receipt note',
    body: defaultTerms.receipt,
  },
]
