import { ChevronLeft, ChevronRight, Download, Eye, Loader2, Mail, MessageCircle, Save } from 'lucide-react'
import { useState } from 'react'
import { company } from '../config/company.ts'
import { DOC_LABEL, DOC_TYPES, PAYMENT_METHODS } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import { useScreenSize } from '../hooks/useScreenSize.ts'
import { displayNumber } from '../utils/document.ts'
import { addDaysISO, formatDisplayDate } from '../utils/dates.ts'
import { formatMoney } from '../utils/money.ts'
import { fieldId } from '../utils/validate.ts'
import { amountInWords } from '../utils/words.ts'
import { LineItemsEditor } from './LineItemsEditor.tsx'
import { NumberField } from './NumberField.tsx'
import { StatusBadge } from './StatusBadge.tsx'
import { SuggestInput } from './SuggestInput.tsx'

const STEPS = ['Customer', 'Items', 'Totals', 'Review'] as const

function toNumber(value: string): number {
  if (value.trim() === '') return 0
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

export function DocumentForm({ onPreview }: { onPreview: () => void }) {
  const editor = useEditor()
  const { isMobile } = useScreenSize()
  const [step, setStep] = useState(0)
  const { doc, errors, totals, status } = editor
  const show = (index: number) => (isMobile && step !== index ? 'hidden' : '')
  const recent = [...editor.documents].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const customerSuggestions = editor.customers
    .filter((customer) => {
      const query = doc.customer.name.trim().toLowerCase()
      if (!query) return true
      return `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(query)
    })
    .slice(0, 6)
    .map((customer) => ({
      id: customer.id,
      label: customer.name,
      hint: [customer.phone, customer.email].filter(Boolean).join(' · '),
    }))
  const paidValue = doc.type === 'receipt' ? totals.total : (doc.payments[0]?.amount ?? 0)

  return (
    <div className="grid gap-4 pb-40 md:grid-cols-2 md:items-start md:pb-0 lg:grid-cols-1">
      {Object.keys(errors).length > 0 ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-100">
          Please fix the highlighted fields before saving.
        </div>
      ) : null}
      {status === 'overdue' ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-100">
          This invoice is overdue. Balance due {formatMoney(totals.balance)}.
        </div>
      ) : null}
      {status === 'expired' ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
          This quotation passed its validity date on {formatDisplayDate(addDaysISO(doc.issueDate, doc.validityDays))}.
        </div>
      ) : null}
      {doc.persisted ? (
        <div className="rounded-xl border border-brand-line bg-brand-ice px-3 py-2 text-sm text-brand-navy dark:border-white/10 dark:bg-white/5 dark:text-white">
          {displayNumber(doc.number)} is stored and cannot be edited. Void it from Storage, then issue a new document.
        </div>
      ) : null}
      {editor.uploadFailedId === doc.id ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <p>The document row is saved, but the PDF did not upload.</p>
          <button type="button" className="btn btn-secondary mt-2" disabled={editor.pdfBusy} onClick={() => void editor.retryUpload()}>
            Retry upload
          </button>
        </div>
      ) : null}

      <div inert={doc.persisted || undefined} className="contents">
      <section className={`card space-y-4 ${show(0)}`}>
        <div className="hidden grid-cols-3 gap-1 rounded-xl bg-brand-ice p-1 lg:grid dark:bg-white/5">
          {DOC_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              aria-pressed={doc.type === type.id}
              disabled={doc.persisted}
              onClick={() => editor.setType(type.id)}
              className={
                doc.type === type.id
                  ? 'min-h-11 rounded-lg bg-gradient-to-r from-brand-navy to-brand-primary px-2 py-2.5 text-sm font-semibold text-white shadow'
                  : 'min-h-11 rounded-lg px-2 py-2.5 text-sm font-semibold text-brand-slate hover:bg-white dark:text-brand-line dark:hover:bg-white/10'
              }
            >
              {type.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-brand-navy dark:text-white">
            {DOC_LABEL[doc.type]} {displayNumber(doc.number)}
          </p>
          <StatusBadge status={status} />
        </div>
        {doc.persisted && doc.type === 'quotation' ? (
          <button type="button" className="btn btn-secondary hidden md:inline-flex" onClick={() => editor.convertTo('invoice')}>
            Convert to invoice
          </button>
        ) : null}
        {doc.persisted && doc.type === 'invoice' ? (
          <button type="button" className="btn btn-secondary hidden md:inline-flex" onClick={() => editor.convertTo('receipt')}>
            Convert to receipt
          </button>
        ) : null}
        {doc.type === 'quotation' ? (
          <button type="button" className="btn btn-secondary" onClick={editor.toggleAccepted}>
            {doc.accepted ? 'Accepted — click to undo' : 'Mark accepted'}
          </button>
        ) : null}
        {recent.length > 0 ? (
          <div className="hidden md:block">
            <label className="label" htmlFor="open-saved">
              Open saved
            </label>
            <select
              id="open-saved"
              className="field"
              value={recent.some((item) => item.id === doc.id) ? doc.id : ''}
              onChange={(event) => {
                if (event.target.value) editor.openSaved(event.target.value)
              }}
            >
              {recent.some((item) => item.id === doc.id) ? null : <option value="">Current draft</option>}
              {recent.map((item) => (
                <option key={item.id} value={item.id}>
                  {DOC_LABEL[item.type]} {item.number} · {item.customer.name.trim() || 'No customer'}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div>
          <p className="label">Document number</p>
          <p id={fieldId('number')} className="field flex items-center bg-brand-ice dark:bg-white/5">
            {displayNumber(doc.number)}
          </p>
          <p className="mt-1 text-xs text-brand-slate dark:text-brand-line">The server assigns the number when you save. Numbers are never reused.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={fieldId('issueDate')}>
              Issue date
            </label>
            <input
              id={fieldId('issueDate')}
              type="date"
              className={`field ${errors.issueDate ? 'field-invalid' : ''}`}
              value={doc.issueDate}
              onChange={(event) => editor.update({ issueDate: event.target.value })}
            />
            <ErrorText errorKey="issueDate" />
          </div>
          {doc.type === 'invoice' ? (
            <div>
              <label className="label" htmlFor={fieldId('dueDate')}>
                Due date
              </label>
              <input
                id={fieldId('dueDate')}
                type="date"
                className={`field ${errors.dueDate ? 'field-invalid' : ''}`}
                value={doc.dueDate}
                onChange={(event) => editor.update({ dueDate: event.target.value })}
              />
              <ErrorText errorKey="dueDate" />
            </div>
          ) : null}
          {doc.type === 'quotation' ? (
            <div>
              <label className="label" htmlFor={fieldId('validityDays')}>
                Valid for (days)
              </label>
              <NumberField
                id={fieldId('validityDays')}
                min={1}
                step={1}
                invalid={Boolean(errors.validityDays)}
                value={doc.validityDays}
                onChange={(event) => editor.update({ validityDays: toNumber(event.target.value) })}
              />
              <p className="mt-1 text-xs text-brand-slate dark:text-brand-line">
                Valid until {formatDisplayDate(addDaysISO(doc.issueDate, doc.validityDays))}
              </p>
              <ErrorText errorKey="validityDays" />
            </div>
          ) : null}
          {doc.type === 'receipt' ? (
            <p className="self-end text-xs leading-5 text-brand-slate dark:text-brand-line">A receipt records full payment on the issue date.</p>
          ) : null}
        </div>
      </section>

      <section className={`card space-y-3 ${show(0)}`}>
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Customer</h2>
        <div>
          <label className="label" htmlFor={fieldId('customer.name')}>
            Name
          </label>
          <SuggestInput
            id={fieldId('customer.name')}
            value={doc.customer.name}
            placeholder="Customer or company name"
            invalid={Boolean(errors['customer.name'])}
            suggestions={customerSuggestions}
            onChange={(value) => editor.updateCustomer({ name: value })}
            onPick={editor.selectCustomer}
          />
          <ErrorText errorKey="customer.name" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={fieldId('customer.phone')}>
              Phone
            </label>
            <input
              id={fieldId('customer.phone')}
              type="tel"
              className={`field ${errors['customer.phone'] ? 'field-invalid' : ''}`}
              inputMode="tel"
              autoComplete="tel"
              value={doc.customer.phone}
              onChange={(event) => editor.updateCustomer({ phone: event.target.value })}
            />
            <ErrorText errorKey="customer.phone" />
          </div>
          <div>
            <label className="label" htmlFor={fieldId('customer.email')}>
              Email
            </label>
            <input
              id={fieldId('customer.email')}
              type="email"
              autoComplete="email"
              className={`field ${errors['customer.email'] ? 'field-invalid' : ''}`}
              value={doc.customer.email}
              onChange={(event) => editor.updateCustomer({ email: event.target.value })}
            />
            <ErrorText errorKey="customer.email" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor={fieldId('customer.address')}>
            Address
          </label>
          <textarea
            id={fieldId('customer.address')}
            className="field min-h-20 resize-y"
            value={doc.customer.address}
            onChange={(event) => editor.updateCustomer({ address: event.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor={fieldId('customer.tpin')}>
            TPIN (optional)
          </label>
          <input
            id={fieldId('customer.tpin')}
            className="field"
            value={doc.customer.tpin}
            onChange={(event) => editor.updateCustomer({ tpin: event.target.value })}
          />
        </div>
      </section>

      <section className={`card space-y-3 ${show(1)}`}>
        <div>
          <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Line items</h2>
          <p className="mt-1 text-xs text-brand-slate dark:text-brand-line">Saved descriptions are suggested the next time you type them.</p>
        </div>
        <LineItemsEditor />
      </section>

      <section className={`card space-y-4 ${show(2)}`}>
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Totals</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full min-w-0 flex-1 sm:min-w-40">
            <label className="label" htmlFor={fieldId('discount')}>
              Discount
            </label>
            <NumberField
              id={fieldId('discount')}
              min={0}
              invalid={Boolean(errors.discount)}
              value={doc.discountValue}
              onChange={(event) => editor.update({ discountValue: toNumber(event.target.value) })}
            />
            <ErrorText errorKey="discount" />
          </div>
          <div className="grid grid-cols-2 rounded-xl bg-brand-ice p-1 dark:bg-white/5">
            <button
              type="button"
              aria-pressed={doc.discountMode === 'percent'}
              className={doc.discountMode === 'percent' ? 'rounded-lg bg-white px-3 py-2 text-sm font-semibold text-brand-primary shadow dark:bg-brand-primary dark:text-white' : 'rounded-lg px-3 py-2 text-sm font-semibold text-brand-slate'}
              onClick={() => editor.update({ discountMode: 'percent' })}
            >
              %
            </button>
            <button
              type="button"
              aria-pressed={doc.discountMode === 'amount'}
              className={doc.discountMode === 'amount' ? 'rounded-lg bg-white px-3 py-2 text-sm font-semibold text-brand-primary shadow dark:bg-brand-primary dark:text-white' : 'rounded-lg px-3 py-2 text-sm font-semibold text-brand-slate'}
              onClick={() => editor.update({ discountMode: 'amount' })}
            >
              K
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={doc.vatEnabled}
            aria-label="Include VAT"
            onClick={() => editor.update({ vatEnabled: !doc.vatEnabled })}
            className={`relative h-6 w-11 rounded-full transition ${doc.vatEnabled ? 'bg-brand-primary' : 'bg-brand-line dark:bg-white/20'}`}
          >
            <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${doc.vatEnabled ? 'translate-x-5' : ''}`} />
          </button>
          <div className="w-28">
            <label className="label" htmlFor={fieldId('vatRate')}>
              VAT %
            </label>
            <NumberField
              id={fieldId('vatRate')}
              min={0}
              max={100}
              invalid={Boolean(errors.vatRate)}
              value={doc.vatRate}
              onChange={(event) => editor.update({ vatRate: toNumber(event.target.value) })}
            />
          </div>
          <p className="text-sm text-brand-slate dark:text-brand-line">{doc.vatEnabled ? 'VAT is included' : 'VAT is off'}</p>
        </div>
        <ErrorText errorKey="vatRate" />
        <dl className="space-y-2 text-sm" aria-live="polite">
          <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
          <Row label="Discount" value={totals.discount > 0 ? `-${formatMoney(totals.discount)}` : formatMoney(0)} />
          <Row label={doc.vatEnabled ? `VAT ${doc.vatRate}%` : 'VAT'} value={formatMoney(totals.vat)} />
          <div className="flex items-center justify-between rounded-xl bg-brand-navy px-3 py-2 text-white">
            <dt className="font-semibold">Total</dt>
            <dd id="document-total" data-total={totals.total} className="text-lg font-bold">
              {formatMoney(totals.total)}
            </dd>
          </div>
        </dl>
        <p className="text-xs leading-5 text-brand-slate dark:text-brand-line">{amountInWords(totals.total)}</p>
      </section>

      <section className={`card space-y-3 ${show(2)}`}>
        <div>
          <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Payment</h2>
          <p className="mt-1 text-xs text-brand-slate dark:text-brand-line">Status follows the due date and the amount paid.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={fieldId('amountPaid')}>
              Amount paid
            </label>
            <NumberField
              id={fieldId('amountPaid')}
              min={0}
              readOnly={doc.type === 'receipt'}
              invalid={Boolean(errors.amountPaid)}
              value={paidValue}
              onChange={(event) => editor.setAmountPaid(toNumber(event.target.value))}
            />
            <ErrorText errorKey="amountPaid" />
          </div>
          <div>
            <label className="label" htmlFor="payment-method">
              Method
            </label>
            <select
              id="payment-method"
              className="field"
              value={doc.paymentMethod}
              onChange={(event) => editor.setPaymentMethod(event.target.value as typeof doc.paymentMethod)}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="payment-reference">
            Payment reference
          </label>
          <input id="payment-reference" className="field" value={doc.paymentReference} onChange={(event) => editor.setPaymentReference(event.target.value)} />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-brand-ice px-3 py-2 dark:bg-white/5">
          <span className="text-sm text-brand-slate dark:text-brand-line">Balance due</span>
          <span className={`text-base font-bold ${status === 'paid' ? 'text-emerald-700' : status === 'overdue' ? 'text-red-600' : 'text-brand-primary'}`}>
            {formatMoney(totals.balance)}
          </span>
        </div>
      </section>

      <TemplateSection className={show(2)} kind="notes" title="Notes" rows={3} value={doc.notes} onChange={(value) => editor.update({ notes: value })} />
      <TemplateSection className={show(2)} kind="terms" title="Terms and conditions" rows={4} value={doc.terms} onChange={(value) => editor.update({ terms: value })} />

      <section className={`card ${show(2)}`}>
        <div className="flex items-center gap-3">
          <img src={company.stamp} alt="" className="h-16 w-16 shrink-0 object-contain" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Paid stamp</h2>
            <p className="mt-1 text-xs leading-5 text-brand-slate dark:text-brand-line">
              {status === 'paid'
                ? 'This paid stamp is on the document, including the PDF and printout.'
                : 'The paid stamp appears once this document is fully paid.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={doc.stampApplied}
            aria-label="Apply paid stamp"
            onClick={() => editor.update({ stampApplied: !doc.stampApplied })}
            className={`relative h-11 w-16 shrink-0 rounded-full transition before:absolute before:-inset-2 before:content-[''] ${doc.stampApplied ? 'bg-brand-primary' : 'bg-brand-line dark:bg-white/20'}`}
          >
            <span className={`absolute top-1.5 left-1.5 h-8 w-8 rounded-full bg-white shadow transition ${doc.stampApplied ? 'translate-x-6' : ''}`} />
          </button>
        </div>
      </section>

      </div>
      <section className={`card space-y-4 md:hidden ${show(3)}`}>
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Review</h2>
        <p className="text-sm text-brand-slate dark:text-brand-line">
          {DOC_LABEL[doc.type]} {displayNumber(doc.number)} · {doc.customer.name.trim() || 'No customer'}
        </p>
        <p className="text-lg font-semibold text-brand-navy dark:text-white">{formatMoney(totals.total)}</p>
        <p className="text-sm text-brand-slate dark:text-brand-line">Balance due {formatMoney(totals.balance)}</p>
        <div className="grid gap-2">
          <button type="button" className="btn btn-secondary w-full" onClick={onPreview}>
            <Eye className="h-4 w-4" />
            Preview
          </button>
          <button type="button" className="btn btn-primary w-full" disabled={doc.persisted || editor.pdfBusy} onClick={() => void editor.save()}>
            <Save className="h-4 w-4" />
            {doc.persisted ? 'Saved' : 'Save'}
          </button>
          {doc.persisted && doc.type === 'quotation' ? (
            <button type="button" className="btn btn-secondary w-full" onClick={() => editor.convertTo('invoice')}>
              Convert to invoice
            </button>
          ) : null}
          {doc.persisted && doc.type === 'invoice' ? (
            <button type="button" className="btn btn-secondary w-full" onClick={() => editor.convertTo('receipt')}>
              Convert to receipt
            </button>
          ) : null}
          <button type="button" className="btn btn-secondary w-full" disabled={editor.pdfBusy} onClick={() => void editor.downloadPdf()}>
            {editor.pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={() => void editor.shareWhatsApp()}>
            <MessageCircle className="h-4 w-4" />
            Share via WhatsApp
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={() => void editor.shareEmail()}>
            <Mail className="h-4 w-4" />
            Email
          </button>
        </div>
      </section>

      <div inert={doc.persisted || undefined} className="contents">
      <section className={`card space-y-3 ${show(2)}`}>
        <h2 className="text-sm font-semibold text-brand-navy dark:text-white">Payment details</h2>
        <textarea
          className="field min-h-52 resize-y"
          aria-label="Payment details"
          value={doc.paymentDetails}
          onChange={(event) => editor.update({ paymentDetails: event.target.value })}
        />
        <p className="text-xs text-brand-slate dark:text-brand-line">Saving stores this document permanently. The number is assigned then.</p>
      </section>
      </div>

      <div className="fixed inset-x-3 z-20 space-y-2 rounded-2xl border border-brand-line bg-white/95 p-3 shadow-card backdrop-blur dark:border-white/10 dark:bg-[#141432]/95 md:hidden" style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
        {step === 1 ? (
          <div className="flex items-center justify-between text-sm">
            <span className="text-brand-slate dark:text-brand-line">Total</span>
            <span className="font-semibold text-brand-navy dark:text-white">{formatMoney(totals.total)}</span>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wide text-brand-slate dark:text-brand-line">
            {step + 1} / {STEPS.length} · {STEPS[step]}
          </p>
          <div className="flex gap-1" aria-hidden="true">
            {STEPS.map((label, index) => (
              <span key={label} className={`h-1.5 w-6 rounded-full ${index <= step ? 'bg-brand-primary' : 'bg-brand-line dark:bg-white/20'}`} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep((current) => Math.min(STEPS.length - 1, current + 1))}>
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onPreview}>
              <Eye className="h-4 w-4" />
              Preview
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-brand-slate dark:text-brand-line">
      <dt>{label}</dt>
      <dd className="font-medium text-brand-midnight dark:text-white">{value}</dd>
    </div>
  )
}

function ErrorText({ errorKey }: { errorKey: string }) {
  const { errors } = useEditor()
  const message = errors[errorKey]
  if (!message) return null
  return (
    <p id={`${fieldId(errorKey)}-error`} className="mt-1 text-xs font-medium text-red-600 dark:text-red-300">
      {message}
    </p>
  )
}

function TemplateSection({
  className = '',
  kind,
  title,
  rows,
  value,
  onChange,
}: {
  className?: string
  kind: 'notes' | 'terms'
  title: string
  rows: number
  value: string
  onChange: (value: string) => void
}) {
  const { templates, userTemplates, applyTemplate, saveTemplate, requestDeleteTemplate } = useEditor()
  const fieldName = kind === 'notes' ? 'note-template-name' : 'terms-template-name'
  return (
    <section className={`card space-y-3 ${className}`}>
      <h2 className="text-sm font-semibold text-brand-navy dark:text-white">{title}</h2>
      <select
        className="field"
        aria-label={`Insert a ${kind} template`}
        value=""
        onChange={(event) => {
          if (event.target.value) applyTemplate(event.target.value)
        }}
      >
        <option value="">Insert a template…</option>
        {templates
          .filter((template) => template.kind === kind)
          .map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
            </option>
          ))}
      </select>
      <textarea className="field resize-y" rows={rows} aria-label={title} value={value} onChange={(event) => onChange(event.target.value)} />
      <TemplateSaver id={fieldName} onSave={(name) => saveTemplate(kind, name)} />
      {userTemplates
        .filter((template) => template.kind === kind)
        .map((template) => (
          <div key={template.id} className="flex items-center justify-between rounded-lg bg-brand-ice px-3 py-2 text-sm dark:bg-white/5">
            <span>{template.name}</span>
            <button type="button" className="min-h-11 px-3 text-sm font-semibold text-red-600" onClick={() => requestDeleteTemplate(template.id)}>
              Delete
            </button>
          </div>
        ))}
    </section>
  )
}

function TemplateSaver({ id, onSave }: { id: string; onSave: (name: string) => boolean }) {
  const [name, setName] = useState('')
  return (
    <div className="flex gap-2">
      <input id={id} className="field" placeholder="Save current text as…" value={name} onChange={(event) => setName(event.target.value)} />
      <button
        type="button"
        className="btn btn-secondary shrink-0"
        onClick={() => {
          if (onSave(name)) setName('')
        }}
      >
        Save
      </button>
    </div>
  )
}
