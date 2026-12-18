/**
 * Browser persistence for CodeTech documents.
 * UI code should go through this module so it can later be swapped for Supabase or Firebase.
 */
import { createDefaultSettings, DEFAULT_DUE_DAYS, DEFAULT_PAYMENT_METHOD, DEFAULT_VALIDITY_DAYS, resolvePaymentDetails } from '../config/defaults.ts'
import type {
  CatalogItem,
  Customer,
  DocRecord,
  DocType,
  LineItem,
  Party,
  Payment,
  PaymentMethod,
  Settings,
  StoreShape,
  TemplateId,
  TextTemplate,
} from '../types.ts'
import { addDaysISO, todayISO } from '../utils/dates.ts'
import { emptyItem, normalizeReceipt } from '../utils/document.ts'
import { uid } from '../utils/id.ts'

export const STORAGE_KEY = 'codetech.v1'
export const THEME_KEY = 'codetech.theme'
const RETIRED_DOCUMENTS_KEY = 'codetech.v1.retired'

export function createEmptyStore(): StoreShape {
  return {
    version: 1,
    documents: [],
    customers: [],
    catalog: [],
    templates: [],
    settings: createDefaultSettings(),
    draft: null,
  }
}

export function loadStore(): StoreShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyStore()
    const parsed = JSON.parse(raw) as unknown
    retireDeviceDocuments(parsed)
    return sanitizeStore(parsed)
  } catch {
    return createEmptyStore()
  }
}

function retireDeviceDocuments(value: unknown): void {
  if (!isRecord(value) || !Array.isArray(value.documents) || value.documents.length === 0) return
  if (localStorage.getItem(RETIRED_DOCUMENTS_KEY)) return
  localStorage.setItem(RETIRED_DOCUMENTS_KEY, JSON.stringify(value.documents))
}

export function persistStore(store: StoreShape): void {
  const draft = store.draft && !store.draft.persisted ? { ...store.draft, number: '', persisted: false, voidedAt: null } : null
  const settings: Settings = {
    ...store.settings,
    usedNumbers: [],
    counters: { invoice: 1, quotation: 1, receipt: 1 },
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...store, documents: [], draft, settings }))
}

export function upsertDocument(documents: DocRecord[], doc: DocRecord): DocRecord[] {
  const index = documents.findIndex((item) => item.id === doc.id)
  if (index === -1) return [doc, ...documents]
  const next = documents.slice()
  next[index] = doc
  return next
}

export function upsertCustomer(customers: Customer[], party: Party, customerId: string | null): { customers: Customer[]; customerId: string | null } {
  const name = party.name.trim()
  if (!name) return { customers, customerId }
  const phone = party.phone.trim()
  const index = customers.findIndex((customer) => {
    if (customerId && customer.id === customerId) return true
    if (phone && customer.phone.trim() === phone) return true
    return customer.name.trim().toLowerCase() === name.toLowerCase()
  })
  const nextCustomer: Customer = {
    id: index >= 0 ? customers[index]!.id : uid(),
    name,
    phone,
    email: party.email.trim(),
    address: party.address.trim(),
    tpin: party.tpin.trim(),
  }
  if (index === -1) return { customers: [nextCustomer, ...customers], customerId: nextCustomer.id }
  const next = customers.slice()
  next[index] = nextCustomer
  return { customers: next, customerId: nextCustomer.id }
}

export function upsertCatalog(catalog: CatalogItem[], items: LineItem[]): CatalogItem[] {
  const next = catalog.slice()
  for (const item of items) {
    const description = item.description.trim()
    if (!description) continue
    const index = next.findIndex((entry) => entry.description.toLowerCase() === description.toLowerCase())
    const row: CatalogItem = {
      id: index >= 0 ? next[index]!.id : uid(),
      description,
      unit: item.unit.trim() || 'pcs',
      unitPrice: item.unitPrice,
    }
    if (index === -1) next.unshift(row)
    else next[index] = row
  }
  return next
}

function sanitizeStore(value: unknown): StoreShape {
  if (!isRecord(value)) return createEmptyStore()
  const settings = mergeSettings(value.settings)
  return {
    version: 1,
    documents: [],
    customers: asArray(value.customers).map(asCustomer).filter((item): item is Customer => item !== null),
    catalog: asArray(value.catalog).map(asCatalog).filter((item): item is CatalogItem => item !== null),
    templates: asArray(value.templates).map(asTemplate).filter((item): item is TextTemplate => item !== null),
    settings,
    draft: asDoc(value.draft, settings),
  }
}

function mergeSettings(value: unknown): Settings {
  const defaults = createDefaultSettings()
  if (!isRecord(value)) return defaults
  const prefixes = isRecord(value.prefixes) ? value.prefixes : {}
  const terms = isRecord(value.defaultTerms) ? value.defaultTerms : {}
  return {
    prefixes: {
      invoice: cleanPrefix(prefixes.invoice, defaults.prefixes.invoice),
      quotation: cleanPrefix(prefixes.quotation, defaults.prefixes.quotation),
      receipt: cleanPrefix(prefixes.receipt, defaults.prefixes.receipt),
    },
    counters: { invoice: 1, quotation: 1, receipt: 1 },
    usedNumbers: [],
    vatRate: numberOr(value.vatRate, defaults.vatRate),
    paymentDetails: resolvePaymentDetails(value.paymentDetails),
    defaultTerms: {
      invoice: stringOr(terms.invoice, defaults.defaultTerms.invoice),
      quotation: stringOr(terms.quotation, defaults.defaultTerms.quotation),
      receipt: stringOr(terms.receipt, defaults.defaultTerms.receipt),
    },
    accentColor: stringOr(value.accentColor, defaults.accentColor),
    pinHash: typeof value.pinHash === 'string' ? value.pinHash : null,
  }
}

function asDoc(value: unknown, settings: Settings): DocRecord | null {
  if (!isRecord(value)) return null
  if (!isDocType(value.type) || typeof value.id !== 'string') return null
  const issueDate = stringOr(value.issueDate, todayISO())
  const items = asArray(value.items).map(asLine).filter((item): item is LineItem => item !== null)
  return normalizeReceipt({
    id: value.id,
    type: value.type,
    number: '',
    customerId: typeof value.customerId === 'string' ? value.customerId : null,
    customer: asParty(value.customer),
    issueDate,
    dueDate: stringOr(value.dueDate, addDaysISO(issueDate, DEFAULT_DUE_DAYS)),
    validityDays: numberOr(value.validityDays, DEFAULT_VALIDITY_DAYS),
    items: items.length > 0 ? items : [emptyItem()],
    discountMode: value.discountMode === 'amount' ? 'amount' : 'percent',
    discountValue: numberOr(value.discountValue, 0),
    vatEnabled: boolOr(value.vatEnabled, true),
    vatRate: numberOr(value.vatRate, settings.vatRate),
    payments: asArray(value.payments).map(asPayment).filter((item): item is Payment => item !== null),
    paymentMethod: asMethod(value.paymentMethod),
    paymentReference: stringOr(value.paymentReference, ''),
    paymentDetails: typeof value.paymentDetails === 'string' ? resolvePaymentDetails(value.paymentDetails) : settings.paymentDetails,
    notes: stringOr(value.notes, ''),
    terms: stringOr(value.terms, settings.defaultTerms[value.type]),
    accepted: boolOr(value.accepted, false),
    linkedFromId: typeof value.linkedFromId === 'string' ? value.linkedFromId : null,
    linkedToIds: asArray(value.linkedToIds).filter((item): item is string => typeof item === 'string'),
    template: isTemplate(value.template) ? value.template : 'classic',
    signatureDataUrl: typeof value.signatureDataUrl === 'string' ? value.signatureDataUrl : null,
    stampDataUrl: typeof value.stampDataUrl === 'string' ? value.stampDataUrl : null,
    stampApplied: boolOr(value.stampApplied, true),
    persisted: false,
    voidedAt: null,
    createdAt: stringOr(value.createdAt, new Date().toISOString()),
    updatedAt: stringOr(value.updatedAt, new Date().toISOString()),
  })
}

function asParty(value: unknown): Party {
  const record = isRecord(value) ? value : {}
  return {
    name: stringOr(record.name, ''),
    phone: stringOr(record.phone, ''),
    email: stringOr(record.email, ''),
    address: stringOr(record.address, ''),
    tpin: stringOr(record.tpin, ''),
  }
}

function asLine(value: unknown): LineItem | null {
  if (!isRecord(value)) return null
  return {
    id: typeof value.id === 'string' ? value.id : uid(),
    description: stringOr(value.description, ''),
    qty: numberOr(value.qty, 1),
    unit: stringOr(value.unit, 'pcs') || 'pcs',
    unitPrice: numberOr(value.unitPrice, 0),
    discount: numberOr(value.discount, 0),
  }
}

function asPayment(value: unknown): Payment | null {
  if (!isRecord(value)) return null
  return {
    id: typeof value.id === 'string' ? value.id : uid(),
    date: stringOr(value.date, todayISO()),
    amount: numberOr(value.amount, 0),
    method: asMethod(value.method),
    reference: stringOr(value.reference, ''),
    receiptId: typeof value.receiptId === 'string' ? value.receiptId : null,
  }
}

function asCustomer(value: unknown): Customer | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const party = asParty(value)
  if (!party.name.trim()) return null
  return { id: value.id, ...party }
}

function asCatalog(value: unknown): CatalogItem | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const description = stringOr(value.description, '').trim()
  if (!description) return null
  return {
    id: value.id,
    description,
    unit: stringOr(value.unit, 'pcs') || 'pcs',
    unitPrice: numberOr(value.unitPrice, 0),
  }
}

function asTemplate(value: unknown): TextTemplate | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  if (value.kind !== 'notes' && value.kind !== 'terms') return null
  const name = stringOr(value.name, '').trim()
  const body = stringOr(value.body, '').trim()
  if (!name || !body) return null
  return { id: value.id, kind: value.kind, name, body }
}

function cleanPrefix(value: unknown, fallback: string): string {
  const text = stringOr(value, fallback).trim().toUpperCase()
  return /^[A-Z0-9]{2,8}$/.test(text) ? text : fallback
}

function isDocType(value: unknown): value is DocType {
  return value === 'invoice' || value === 'quotation' || value === 'receipt'
}

function asMethod(value: unknown): PaymentMethod {
  if (value === 'cash' || value === 'bank' || value === 'card') return value
  return DEFAULT_PAYMENT_METHOD
}

function isTemplate(value: unknown): value is TemplateId {
  return value === 'classic' || value === 'modern' || value === 'minimal'
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}
