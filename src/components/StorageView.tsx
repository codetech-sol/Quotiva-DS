import { Download, Loader2, Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { DOC_LABEL } from '../config/defaults.ts'
import { formatDisplayDate } from '../utils/dates.ts'
import { formatMoney } from '../utils/money.ts'
import {
  createSignedPdfUrl,
  exportDocuments,
  logAudit,
  publicError,
  searchDocuments,
  voidDocument,
  type StoredDocument,
} from '../services/archive.ts'
import type { DocType, PaymentStatus } from '../types.ts'
import { Modal } from './Modal.tsx'
import { StatusBadge } from './StatusBadge.tsx'

const PAGE_SIZE = 20

type StatusFilter = 'all' | PaymentStatus | 'void'
type TypeFilter = 'all' | DocType

export function StorageView() {
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [docType, setDocType] = useState<TypeFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<'issue_date' | 'document_number' | 'customer_name' | 'total'>('issue_date')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<StoredDocument[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<StoredDocument | null>(null)
  const [voiding, setVoiding] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    searchDocuments({
      search: appliedSearch,
      docType,
      status,
      from,
      to,
      sort,
      direction,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((result) => {
        if (cancelled) return
        setRows(result.rows)
        setTotal(result.total)
        setError('')
      })
      .catch((caught) => {
        if (cancelled) return
        setError(publicError(caught, 'The archive could not be loaded.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [appliedSearch, docType, status, from, to, sort, direction, page])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  async function openDetails(row: StoredDocument) {
    setSelected(row)
    setMessage('')
    await logAudit('view', row.id)
  }

  async function openPdf(row: StoredDocument) {
    setBusy(true)
    setMessage('')
    try {
      const url = await createSignedPdfUrl({ type: row.doc_type, number: row.document_number, issueDate: row.issue_date })
      await logAudit('download', row.id)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (caught) {
      setMessage(publicError(caught, 'The PDF could not be opened. It may still be waiting for upload.'))
    } finally {
      setBusy(false)
    }
  }

  async function confirmVoid() {
    if (!selected) return
    setBusy(true)
    setMessage('')
    try {
      await voidDocument(selected.id, reason)
      setVoiding(false)
      setReason('')
      setSelected({ ...selected, voided_at: new Date().toISOString(), void_reason: reason.trim() })
      setRows((current) => current.map((row) => (row.id === selected.id ? { ...row, voided_at: new Date().toISOString(), void_reason: reason.trim() } : row)))
      setMessage('The document was voided. Its number will not be reused.')
    } catch (caught) {
      setMessage(publicError(caught, 'The document could not be voided.'))
    } finally {
      setBusy(false)
    }
  }

  async function downloadCsv() {
    setBusy(true)
    setMessage('')
    try {
      const exported = await exportDocuments({
        search: appliedSearch,
        docType,
        status,
        from,
        to,
        sort,
        direction,
        page: 1,
        pageSize: PAGE_SIZE,
      })
      const headers = [
        'document_number',
        'doc_type',
        'customer_name',
        'customer_contact',
        'issue_date',
        'due_date',
        'currency',
        'subtotal',
        'discount',
        'vat',
        'total',
        'amount_paid',
        'balance',
        'status',
        'voided_at',
        'void_reason',
      ]
      const lines = [
        headers.join(','),
        ...exported.map((row) =>
          [
            row.document_number,
            row.doc_type,
            row.customer_name,
            row.customer_contact,
            row.issue_date,
            row.due_date ?? '',
            row.currency,
            row.subtotal,
            row.discount,
            row.vat,
            row.total,
            row.amount_paid,
            row.balance,
            row.voided_at ? 'void' : row.status,
            row.voided_at ?? '',
            row.void_reason ?? '',
          ]
            .map(csvCell)
            .join(','),
        ),
      ]
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'quotiva-documents.csv'
      link.click()
      URL.revokeObjectURL(url)
    } catch (caught) {
      setMessage(publicError(caught, 'The CSV could not be exported.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-brand-navy dark:text-white">Storage</h1>
          <p className="mt-1 text-sm text-brand-slate dark:text-brand-line">Every saved document. PDFs open with a link that expires in 60 seconds.</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void downloadCsv()}>
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <form
        className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
          setAppliedSearch(search)
        }}
      >
        <label className="block sm:col-span-2 lg:col-span-3">
          <span className="label">Search</span>
          <span className="mt-1 flex gap-2">
            <input className="field" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Number or customer" aria-label="Search storage" />
            <button type="submit" className="btn btn-primary shrink-0" aria-label="Search">
              <Search className="h-4 w-4" />
            </button>
          </span>
        </label>
        <Select label="Type" value={docType} onChange={(value) => { setDocType(value as TypeFilter); setPage(1) }}>
          <option value="all">All types</option>
          <option value="invoice">Invoice</option>
          <option value="quotation">Quotation</option>
          <option value="receipt">Receipt</option>
        </Select>
        <Select label="Status" value={status} onChange={(value) => { setStatus(value as StatusFilter); setPage(1) }}>
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid</option>
          <option value="overdue">Overdue</option>
          <option value="accepted">Accepted</option>
          <option value="expired">Expired</option>
          <option value="void">Void</option>
        </Select>
        <Select label="Sort" value={`${sort}:${direction}`} onChange={(value) => {
          const [nextSort, nextDirection] = value.split(':')
          setSort(nextSort as typeof sort)
          setDirection(nextDirection as typeof direction)
          setPage(1)
        }}>
          <option value="issue_date:desc">Newest issue date</option>
          <option value="issue_date:asc">Oldest issue date</option>
          <option value="document_number:desc">Number descending</option>
          <option value="document_number:asc">Number ascending</option>
          <option value="customer_name:asc">Customer A–Z</option>
          <option value="total:desc">Highest total</option>
        </Select>
        <label className="block">
          <span className="label">From</span>
          <input className="field" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1) }} />
        </label>
        <label className="block">
          <span className="label">To</span>
          <input className="field" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1) }} />
        </label>
      </form>

      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {message ? <p className="rounded-xl bg-brand-ice px-3 py-2 text-sm text-brand-navy dark:bg-white/10 dark:text-white">{message}</p> : null}
      {loading ? (
        <p className="card flex items-center gap-2 text-sm text-brand-slate">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading documents…
        </p>
      ) : rows.length === 0 ? (
        <p className="card text-sm text-brand-slate dark:text-brand-line">No documents match these filters.</p>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" className="card block w-full text-left" onClick={() => void openDetails(row)}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-brand-navy dark:text-white">{row.document_number}</span>
                    {row.voided_at ? <VoidBadge /> : <StatusBadge status={row.status} />}
                  </span>
                  <span className="mt-1 block truncate text-sm text-brand-slate dark:text-brand-line">{row.customer_name}</span>
                  <span className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-brand-slate">{formatDisplayDate(row.issue_date)}</span>
                    <span className="font-semibold">{formatMoney(row.total)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-brand-slate">
                <tr>
                  <th className="px-2 py-2 font-semibold">Number</th>
                  <th className="px-2 py-2 font-semibold">Customer</th>
                  <th className="px-2 py-2 font-semibold">Issued</th>
                  <th className="px-2 py-2 font-semibold">Total</th>
                  <th className="px-2 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-brand-line dark:border-white/10">
                    <td className="px-2 py-2">
                      <button type="button" className="min-h-11 font-semibold text-brand-primary" onClick={() => void openDetails(row)}>
                        {row.document_number}
                      </button>
                    </td>
                    <td className="px-2 py-2">{row.customer_name}</td>
                    <td className="px-2 py-2">{formatDisplayDate(row.issue_date)}</td>
                    <td className="px-2 py-2">{formatMoney(row.total)}</td>
                    <td className="px-2 py-2">{row.voided_at ? <VoidBadge /> : <StatusBadge status={row.status} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-3">
        <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
          Previous
        </button>
        <p className="text-sm text-brand-slate">
          Page {page} of {pages}
        </p>
        <button type="button" className="btn btn-secondary" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>
          Next
        </button>
      </div>

      {selected ? (
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-brand-navy dark:text-white">
              {DOC_LABEL[selected.doc_type]} {selected.document_number}
            </h2>
            {selected.voided_at ? <VoidBadge /> : <StatusBadge status={selected.status} />}
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <Detail label="Customer" value={selected.customer_name} />
            <Detail label="Contact" value={selected.customer_contact || '—'} />
            <Detail label="Issued" value={formatDisplayDate(selected.issue_date)} />
            <Detail label="Due" value={selected.due_date ? formatDisplayDate(selected.due_date) : '—'} />
            <Detail label="Total" value={formatMoney(selected.total)} />
            <Detail label="Balance" value={formatMoney(selected.balance)} />
            <Detail label="Parent" value={selected.parent_document_id ?? '—'} />
            <Detail label="Void reason" value={selected.void_reason ?? '—'} />
          </dl>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void openPdf(selected)}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Open PDF
            </button>
            {selected.voided_at ? null : (
              <button type="button" className="btn btn-secondary" onClick={() => setVoiding(true)}>
                Void document
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>
        </section>
      ) : null}

      {voiding && selected ? (
        <Modal
          title={`Void ${selected.document_number}?`}
          onClose={() => setVoiding(false)}
          actions={[
            { label: 'Keep document', tone: 'secondary', onClick: () => setVoiding(false) },
            { label: busy ? 'Voiding…' : 'Void', tone: 'danger', onClick: () => void confirmVoid() },
          ]}
        >
          <label className="label" htmlFor="void-reason">
            Reason
          </label>
          <textarea id="void-reason" className="field mt-1 min-h-24" value={reason} onChange={(event) => setReason(event.target.value)} />
          <p className="mt-2 text-xs text-brand-slate">The number stays reserved. Issue a new document for the correction.</p>
        </Modal>
      ) : null}
    </div>
  )
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="field" value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-brand-slate">{label}</dt>
      <dd className="break-words text-brand-midnight dark:text-white">{value}</dd>
    </div>
  )
}

function VoidBadge() {
  return <span className="inline-flex items-center rounded-full bg-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700 ring-1 ring-inset ring-zinc-300">Void</span>
}

function csvCell(value: string | number): string {
  const text = String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}
