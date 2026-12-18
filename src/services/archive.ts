import { z } from 'zod'
import { toDocumentPayload, type DocumentPayload } from '../lib/documentSchema.ts'
import { supabase } from '../lib/supabase.ts'
import type { DocRecord, DocType, PaymentStatus } from '../types.ts'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type StoredDocument = {
  id: string
  doc_type: DocType
  document_number: string
  customer_name: string
  customer_contact: string
  issue_date: string
  due_date: string | null
  currency: string
  subtotal: number
  discount: number
  vat: number
  total: number
  amount_paid: number
  balance: number
  status: PaymentStatus
  payload: DocumentPayload
  parent_document_id: string | null
  created_by: string
  created_at: string
  voided_at: string | null
  void_reason: string | null
}

export function pdfObjectPath(doc: { type: DocType; number: string; issueDate: string }): string {
  const year = /^\d{4}/.test(doc.issueDate) ? doc.issueDate.slice(0, 4) : '0000'
  return `${doc.type}/${year}/${doc.number.trim().toUpperCase()}.pdf`
}

export function publicError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : ''
  if (/jwt|permission|row-level|not allowed|401|403/i.test(message)) return 'You are not allowed to do that.'
  if (/failed to fetch|network|timeout|load failed/i.test(message)) return fallback
  if (message && message.length < 180 && !/key|token|bearer|password|service_role/i.test(message)) return message
  return fallback
}

export async function insertDocument(doc: DocRecord): Promise<StoredDocument> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.issueDate)) throw new Error('Choose an issue date.')
  const payload = toDocumentPayload(doc)
  const parent = doc.linkedFromId && uuidPattern.test(doc.linkedFromId) ? doc.linkedFromId : null
  const { data, error } = await supabase
    .from('documents')
    .insert({
      doc_type: doc.type,
      document_number: 'PENDING',
      customer_name: payload.customer.name,
      customer_contact: '',
      issue_date: doc.issueDate,
      due_date: doc.type === 'invoice' ? doc.dueDate : null,
      currency: 'ZMW',
      subtotal: 0,
      discount: 0,
      vat: 0,
      total: 0,
      amount_paid: 0,
      balance: 0,
      status: 'unpaid',
      payload,
      parent_document_id: parent,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return mapStored(data)
}

export async function uploadDocumentPdf(doc: { type: DocType; number: string; issueDate: string }, file: Blob): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const path = pdfObjectPath(doc)
  const { error } = await supabase.storage.from('documents').upload(path, file, {
    contentType: 'application/pdf',
    upsert: false,
  })
  if (error && !/already exists|duplicate/i.test(error.message)) throw new Error(error.message)
}

export async function createSignedPdfUrl(doc: { type: DocType; number: string; issueDate: string }): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(pdfObjectPath(doc), 60)
  if (error || !data?.signedUrl) throw new Error(error?.message || 'Could not open the PDF.')
  return data.signedUrl
}

export async function logAudit(action: 'login' | 'view' | 'download', documentId: string | null): Promise<void> {
  if (!supabase) return
  await supabase.rpc('log_audit', { p_action: action, p_document_id: documentId })
}

export async function voidDocument(id: string, reason: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('void_document', { p_id: id, p_reason: reason.trim() })
  if (error) throw new Error(error.message)
}

const querySchema = z.object({
  search: z.string().max(80).default(''),
  docType: z.enum(['all', 'invoice', 'quotation', 'receipt']).default('all'),
  status: z.enum(['all', 'paid', 'partial', 'unpaid', 'overdue', 'accepted', 'expired', 'void']).default('all'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).default(''),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).default(''),
  sort: z.enum(['issue_date', 'document_number', 'customer_name', 'total']).default('issue_date'),
  direction: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).max(10000).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
})

export type DocumentQuery = z.infer<typeof querySchema>

export async function searchDocuments(input: DocumentQuery): Promise<{ rows: StoredDocument[]; total: number }> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const query = querySchema.parse(input)
  let request = supabase.from('documents').select('*', { count: 'exact' })
  if (query.docType !== 'all') request = request.eq('doc_type', query.docType)
  if (query.status === 'void') request = request.not('voided_at', 'is', null)
  else if (query.status !== 'all') request = request.eq('status', query.status).is('voided_at', null)
  if (query.from) request = request.gte('issue_date', query.from)
  if (query.to) request = request.lte('issue_date', query.to)
  const search = query.search.trim().replace(/[%_,.()"\\]/g, ' ').replace(/\s+/g, ' ').trim()
  if (search) {
    const pattern = `%${search}%`
    request = request.or(`document_number.ilike."${pattern}",customer_name.ilike."${pattern}"`)
  }
  const from = (query.page - 1) * query.pageSize
  const { data, error, count } = await request
    .order(query.sort, { ascending: query.direction === 'asc' })
    .range(from, from + query.pageSize - 1)
  if (error) throw new Error(error.message)
  return { rows: (data ?? []).map(mapStored), total: count ?? 0 }
}

export async function exportDocuments(input: DocumentQuery): Promise<StoredDocument[]> {
  const pageSize = 100
  const rows: StoredDocument[] = []
  for (let page = 1; page <= 50; page += 1) {
    const result = await searchDocuments({ ...input, page, pageSize })
    rows.push(...result.rows)
    if (rows.length >= result.total || result.rows.length < pageSize) break
  }
  return rows
}

function mapStored(value: unknown): StoredDocument {
  if (!value || typeof value !== 'object') throw new Error('The stored document could not be read.')
  const row = value as Record<string, unknown>
  const docType = row.doc_type
  if (docType !== 'invoice' && docType !== 'quotation' && docType !== 'receipt') {
    throw new Error('The stored document could not be read.')
  }
  return {
    id: String(row.id),
    doc_type: docType,
    document_number: String(row.document_number),
    customer_name: String(row.customer_name ?? ''),
    customer_contact: String(row.customer_contact ?? ''),
    issue_date: String(row.issue_date),
    due_date: row.due_date ? String(row.due_date) : null,
    currency: String(row.currency ?? 'ZMW'),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    vat: Number(row.vat),
    total: Number(row.total),
    amount_paid: Number(row.amount_paid),
    balance: Number(row.balance),
    status: isStatus(row.status) ? row.status : 'unpaid',
    payload: row.payload as DocumentPayload,
    parent_document_id: row.parent_document_id ? String(row.parent_document_id) : null,
    created_by: String(row.created_by ?? ''),
    created_at: String(row.created_at ?? ''),
    voided_at: row.voided_at ? String(row.voided_at) : null,
    void_reason: row.void_reason ? String(row.void_reason) : null,
  }
}

function isStatus(value: unknown): value is PaymentStatus {
  return value === 'paid' || value === 'partial' || value === 'unpaid' || value === 'overdue' || value === 'accepted' || value === 'expired'
}
