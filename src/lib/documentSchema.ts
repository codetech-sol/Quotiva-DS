import { z } from 'zod'
import { lineGross } from '../utils/calculations.ts'
import type { DocRecord } from '../types.ts'

const lineSchema = z.object({
  description: z.string().trim().min(1).max(240),
  qty: z.number().positive().max(1_000_000),
  unit: z.string().trim().min(1).max(20),
  unitPrice: z.number().min(0).max(100_000_000),
  discount: z.number().min(0),
})

export const documentPayloadSchema = z
  .object({
    customer: z.object({
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(40),
      email: z
        .string()
        .trim()
        .max(120)
        .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid email, or leave it blank.'),
      address: z.string().trim().max(300),
      tpin: z.string().trim().max(40),
    }),
    items: z.array(lineSchema).min(1).max(40),
    discountMode: z.enum(['percent', 'amount']),
    discountValue: z.number().min(0),
    vatEnabled: z.boolean(),
    vatRate: z.number().min(0).max(100),
    payments: z
      .array(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          amount: z.number().min(0),
          method: z.enum(['cash', 'bank', 'card']),
          reference: z.string().max(80),
        }),
      )
      .max(20),
    paymentMethod: z.enum(['cash', 'bank', 'card']),
    paymentReference: z.string().max(80),
    paymentDetails: z.string().max(4000),
    notes: z.string().max(4000),
    terms: z.string().max(4000),
    accepted: z.boolean(),
    validityDays: z.number().int().min(1).max(3650),
    stampApplied: z.boolean(),
  })
  .superRefine((payload, context) => {
    payload.items.forEach((item, index) => {
      const gross = lineGross({ id: '', ...item })
      if (item.discount - gross > 0.001) {
        context.addIssue({ code: 'custom', path: ['items', index, 'discount'], message: 'Discount cannot be more than the line amount.' })
      }
    })
    if (payload.discountMode === 'percent' && payload.discountValue > 100) {
      context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Percent discount cannot be more than 100.' })
    }
  })

export type DocumentPayload = z.infer<typeof documentPayloadSchema>

export function toDocumentPayload(doc: DocRecord): DocumentPayload {
  return documentPayloadSchema.parse({
    customer: {
      name: doc.customer.name.trim(),
      phone: doc.customer.phone.trim(),
      email: doc.customer.email.trim(),
      address: doc.customer.address.trim(),
      tpin: doc.customer.tpin.trim(),
    },
    items: doc.items
      .filter((item) => item.description.trim())
      .map((item) => ({
        description: item.description.trim(),
        qty: item.qty,
        unit: item.unit.trim() || 'pcs',
        unitPrice: item.unitPrice,
        discount: item.discount,
      })),
    discountMode: doc.discountMode,
    discountValue: doc.discountValue,
    vatEnabled: doc.vatEnabled,
    vatRate: doc.vatRate,
    payments: doc.payments.map((payment) => ({
      date: payment.date,
      amount: payment.amount,
      method: payment.method,
      reference: payment.reference.trim(),
    })),
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference.trim(),
    paymentDetails: doc.paymentDetails.trim(),
    notes: doc.notes.trim(),
    terms: doc.terms.trim(),
    accepted: doc.accepted,
    validityDays: doc.validityDays,
    stampApplied: doc.stampApplied,
  })
}
