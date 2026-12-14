import type { DocRecord, LineItem, StoreShape } from '../types.ts'
import { calculate, lineGross } from './calculations.ts'

const numberPattern = /^[A-Z0-9][A-Z0-9./-]{0,30}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function fieldId(key: string): string {
  return `field-${key.replace(/\./g, '-')}`
}

export function validateDocument(doc: DocRecord, store: StoreShape): Record<string, string> {
  const errors: Record<string, string> = {}
  const number = doc.number.trim().toUpperCase()

  if (!doc.customer.name.trim()) errors['customer.name'] = 'Enter the customer name.'
  if (doc.customer.email.trim() && !emailPattern.test(doc.customer.email.trim())) {
    errors['customer.email'] = 'Enter a valid email, or leave it blank.'
  }
  if (doc.customer.phone.trim() && doc.customer.phone.replace(/\D/g, '').length < 6) {
    errors['customer.phone'] = 'Enter a valid phone number, or leave it blank.'
  }

  if (!number) errors.number = 'Enter a document number.'
  else if (!numberPattern.test(number)) errors.number = 'Use letters, numbers, and hyphens only.'
  else if (numberTaken(number, doc, store)) errors.number = 'That number is already used.'

  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.issueDate)) errors.issueDate = 'Choose an issue date.'
  if (doc.type === 'invoice') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.dueDate)) errors.dueDate = 'Choose a due date.'
    else if (doc.issueDate && doc.dueDate < doc.issueDate) errors.dueDate = 'The due date cannot be before the issue date.'
  }
  if (doc.type === 'quotation' && (!Number.isFinite(doc.validityDays) || doc.validityDays < 1)) {
    errors.validityDays = 'Enter a validity of at least 1 day.'
  }

  let validLines = 0
  doc.items.forEach((item, index) => {
    if (!rowStarted(item)) return
    if (!item.description.trim()) errors[`items.${index}.description`] = 'Add a description.'
    if (!(item.qty > 0)) errors[`items.${index}.qty`] = 'Quantity must be greater than zero.'
    if (item.unitPrice < 0) errors[`items.${index}.unitPrice`] = 'Price cannot be negative.'
    if (item.discount < 0) errors[`items.${index}.discount`] = 'Discount cannot be negative.'
    else if (item.discount > lineGross(item)) errors[`items.${index}.discount`] = 'Discount cannot be more than the line amount.'
    if (item.description.trim() && item.qty > 0 && item.unitPrice >= 0 && item.discount >= 0 && item.discount <= lineGross(item)) {
      validLines += 1
    }
  })
  if (validLines === 0) errors.items = 'Add at least one item with a description and quantity.'

  if (doc.discountValue < 0) errors.discount = 'Discount cannot be negative.'
  else if (doc.discountMode === 'percent' && doc.discountValue > 100) errors.discount = 'Percent discount cannot be more than 100.'
  else if (doc.discountMode === 'amount') {
    const subtotal = calculate({ ...doc, discountValue: 0 }).subtotal
    if (doc.discountValue > subtotal) errors.discount = 'Discount cannot be more than the subtotal.'
  }

  if (doc.vatRate < 0 || doc.vatRate > 100) errors.vatRate = 'Enter a VAT rate from 0 to 100.'

  const totals = calculate(doc)
  if (totals.amountPaid > totals.total + 0.001) errors.amountPaid = 'Amount paid cannot be more than the total.'

  return errors
}

function rowStarted(item: LineItem): boolean {
  return Boolean(item.description.trim()) || item.unitPrice > 0 || item.discount > 0 || item.qty !== 1 || item.unit !== 'pcs'
}

function numberTaken(number: string, doc: DocRecord, store: StoreShape): boolean {
  const owned = store.documents.find((item) => item.id === doc.id)
  const takenByDoc = store.documents.some((item) => item.id !== doc.id && item.number.toUpperCase() === number)
  const takenByLedger = store.settings.usedNumbers.some((item) => item.toUpperCase() === number) && owned?.number.toUpperCase() !== number
  return takenByDoc || takenByLedger
}
