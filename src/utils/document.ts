import {
  DEFAULT_DUE_DAYS,
  DEFAULT_PAYMENT_METHOD,
  DEFAULT_VALIDITY_DAYS,
} from '../config/defaults.ts'
import type { DocRecord, DocType, LineItem, Party, Payment, Settings, StoreShape } from '../types.ts'
import { calculate } from './calculations.ts'
import { addDaysISO, todayISO } from './dates.ts'
import { uid } from './id.ts'

export function emptyParty(): Party {
  return { name: '', phone: '', email: '', address: '', tpin: '' }
}

export function emptyItem(): LineItem {
  return { id: uid(), description: '', qty: 1, unit: 'pcs', unitPrice: 0, discount: 0 }
}

export function createDocument(type: DocType, settings: Settings): DocRecord {
  const issueDate = todayISO()
  const now = new Date().toISOString()
  return normalizeReceipt({
    id: uid(),
    type,
    number: '',
    customerId: null,
    customer: emptyParty(),
    issueDate,
    dueDate: addDaysISO(issueDate, DEFAULT_DUE_DAYS),
    validityDays: DEFAULT_VALIDITY_DAYS,
    items: [emptyItem()],
    discountMode: 'percent',
    discountValue: 0,
    vatEnabled: true,
    vatRate: settings.vatRate,
    payments: [],
    paymentMethod: DEFAULT_PAYMENT_METHOD,
    paymentReference: '',
    paymentDetails: settings.paymentDetails,
    notes: '',
    terms: settings.defaultTerms[type],
    accepted: false,
    linkedFromId: null,
    linkedToIds: [],
    template: 'classic',
    signatureDataUrl: null,
    stampDataUrl: null,
    stampApplied: true,
    persisted: false,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  })
}

export function normalizeReceipt(doc: DocRecord): DocRecord {
  if (doc.type !== 'receipt') return doc
  const total = calculate(doc).total
  const current = doc.payments[0]
  const payment: Payment = {
    id: current?.id ?? uid(),
    date: doc.issueDate,
    amount: total,
    method: doc.paymentMethod,
    reference: doc.paymentReference,
    receiptId: current?.receiptId ?? null,
  }
  if (
    doc.payments.length === 1 &&
    current &&
    current.amount === payment.amount &&
    current.method === payment.method &&
    current.date === payment.date &&
    current.reference === payment.reference
  ) {
    return doc
  }
  return { ...doc, payments: [payment] }
}

export function prepareDocument(doc: DocRecord): DocRecord {
  const items = doc.items
    .filter((item) => item.description.trim())
    .map((item) => ({
      id: item.id,
      description: item.description.trim(),
      qty: item.qty,
      unit: item.unit.trim() || 'pcs',
      unitPrice: item.unitPrice,
      discount: item.discount,
    }))
  return normalizeReceipt({
    ...doc,
    number: doc.number.trim().toUpperCase(),
    customer: {
      name: doc.customer.name.trim(),
      phone: doc.customer.phone.trim(),
      email: doc.customer.email.trim(),
      address: doc.customer.address.trim(),
      tpin: doc.customer.tpin.trim(),
    },
    items: items.length > 0 ? items : [emptyItem()],
    notes: doc.notes.trim(),
    terms: doc.terms.trim(),
    paymentDetails: doc.paymentDetails.trim(),
    paymentReference: doc.paymentReference.trim(),
    updatedAt: new Date().toISOString(),
  })
}

export function fingerprint(doc: DocRecord): string {
  return JSON.stringify({
    id: doc.id,
    type: doc.type,
    number: doc.number,
    customerId: doc.customerId,
    customer: {
      name: doc.customer.name,
      phone: doc.customer.phone,
      email: doc.customer.email,
      address: doc.customer.address,
      tpin: doc.customer.tpin,
    },
    issueDate: doc.issueDate,
    dueDate: doc.dueDate,
    validityDays: doc.validityDays,
    items: doc.items.map((item) => ({
      id: item.id,
      description: item.description,
      qty: item.qty,
      unit: item.unit,
      unitPrice: item.unitPrice,
      discount: item.discount,
    })),
    discountMode: doc.discountMode,
    discountValue: doc.discountValue,
    vatEnabled: doc.vatEnabled,
    vatRate: doc.vatRate,
    payments: doc.payments.map((payment) => ({
      id: payment.id,
      date: payment.date,
      amount: payment.amount,
      method: payment.method,
      reference: payment.reference,
      receiptId: payment.receiptId,
    })),
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference,
    paymentDetails: doc.paymentDetails,
    notes: doc.notes,
    terms: doc.terms,
    accepted: doc.accepted,
    template: doc.template,
    stampApplied: doc.stampApplied,
  })
}

export function hasContent(doc: DocRecord, settings: Settings): boolean {
  if (doc.customer.name.trim() || doc.customer.phone.trim() || doc.customer.email.trim()) return true
  if (doc.customer.address.trim() || doc.customer.tpin.trim() || doc.notes.trim()) return true
  if (doc.terms.trim() !== settings.defaultTerms[doc.type].trim()) return true
  if (doc.paymentDetails.trim() !== settings.paymentDetails.trim()) return true
  if (doc.discountValue > 0 || doc.accepted || !doc.vatEnabled || doc.vatRate !== settings.vatRate) return true
  if (doc.paymentMethod !== DEFAULT_PAYMENT_METHOD || doc.paymentReference.trim()) return true
  if (!doc.stampApplied) return true
  if (doc.payments.some((payment) => payment.amount > 0)) return true
  if (doc.issueDate !== todayISO()) return true
  if (doc.type === 'invoice' && doc.dueDate !== addDaysISO(doc.issueDate, DEFAULT_DUE_DAYS)) return true
  if (doc.type === 'quotation' && doc.validityDays !== DEFAULT_VALIDITY_DAYS) return true
  return doc.items.some(
    (item) => item.description.trim() || item.unitPrice > 0 || item.discount > 0 || item.qty !== 1 || item.unit !== 'pcs',
  )
}

export function displayNumber(number: string): string {
  const trimmed = number.trim()
  return trimmed ? trimmed.toUpperCase() : 'Assigned on save'
}

export function isDirty(doc: DocRecord, store: StoreShape): boolean {
  if (doc.persisted) return false
  const saved = store.documents.find((item) => item.id === doc.id)
  if (saved) return fingerprint(saved) !== fingerprint(doc)
  return hasContent(doc, store.settings)
}
