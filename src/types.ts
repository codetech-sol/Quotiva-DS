export type DocType = 'invoice' | 'quotation' | 'receipt'

export type PaymentStatus = 'paid' | 'partial' | 'unpaid' | 'overdue' | 'accepted' | 'expired'

export type PaymentMethod = 'cash' | 'bank' | 'card'

export type DiscountMode = 'percent' | 'amount'

export type TemplateId = 'classic' | 'modern' | 'minimal'

export type Party = {
  name: string
  phone: string
  email: string
  address: string
  tpin: string
}

export type Customer = Party & {
  id: string
}

export type LineItem = {
  id: string
  description: string
  qty: number
  unit: string
  unitPrice: number
  discount: number
}

export type CatalogItem = {
  id: string
  description: string
  unit: string
  unitPrice: number
}

export type Payment = {
  id: string
  date: string
  amount: number
  method: PaymentMethod
  reference: string
  receiptId: string | null
}

export type DocRecord = {
  id: string
  type: DocType
  number: string
  customerId: string | null
  customer: Party
  issueDate: string
  dueDate: string
  validityDays: number
  items: LineItem[]
  discountMode: DiscountMode
  discountValue: number
  vatEnabled: boolean
  vatRate: number
  payments: Payment[]
  paymentMethod: PaymentMethod
  paymentReference: string
  paymentDetails: string
  notes: string
  terms: string
  accepted: boolean
  linkedFromId: string | null
  linkedToIds: string[]
  template: TemplateId
  signatureDataUrl: string | null
  stampDataUrl: string | null
  stampApplied: boolean
  persisted: boolean
  voidedAt: string | null
  createdAt: string
  updatedAt: string
}

export type TextTemplate = {
  id: string
  kind: 'notes' | 'terms'
  name: string
  body: string
}

export type Settings = {
  prefixes: Record<DocType, string>
  counters: Record<DocType, number>
  usedNumbers: string[]
  vatRate: number
  paymentDetails: string
  defaultTerms: Record<DocType, string>
  accentColor: string
  pinHash: string | null
}

export type StoreShape = {
  version: 1
  documents: DocRecord[]
  customers: Customer[]
  catalog: CatalogItem[]
  templates: TextTemplate[]
  settings: Settings
  draft: DocRecord | null
}

export type Totals = {
  subtotal: number
  discount: number
  taxable: number
  vat: number
  total: number
  amountPaid: number
  balance: number
}
