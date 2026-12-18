import { useLayoutEffect, useRef, useState } from 'react'
import { company } from '../config/company.ts'
import { DOC_LABEL, paymentMethodLabel } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import { lineAmount } from '../utils/calculations.ts'
import { displayNumber } from '../utils/document.ts'
import { addDaysISO, formatDisplayDate } from '../utils/dates.ts'
import { formatMoney, formatQty } from '../utils/money.ts'
import { amountInWords } from '../utils/words.ts'
import { Logo, Tagline } from './Logo.tsx'
import { StatusBadge } from './StatusBadge.tsx'

export function DocumentPreview() {
  const { doc, totals, status, previewRef, mobilePane } = useEditor()
  const frameRef = useRef<HTMLDivElement>(null)
  const fitRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [fitScale, setFitScale] = useState(1)
  const [frameHeight, setFrameHeight] = useState(1123)
  const visibleItems = doc.items.filter((item) => item.description.trim() || item.unitPrice > 0 || item.discount > 0)
  const rows = visibleItems.length > 0 ? visibleItems : doc.items.slice(0, 1)
  const number = displayNumber(doc.number)
  const signLabel = doc.type === 'receipt' ? 'Received by' : 'Authorized signature'

  useLayoutEffect(() => {
    const frame = frameRef.current
    const sheet = previewRef.current
    if (!frame || !sheet) return
    const update = () => {
      const width = sheet.offsetWidth || 794
      const styles = getComputedStyle(frame)
      const padding = Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight)
      const available = Math.max(0, frame.clientWidth - padding)
      const nextScale = Math.min(1, Math.max(0.2, available / width))
      setScale(nextScale)
      setFrameHeight(sheet.offsetHeight * nextScale)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(frame)
    observer.observe(sheet)
    return () => observer.disconnect()
  }, [doc, mobilePane, previewRef, totals])

  useLayoutEffect(() => {
    const page = previewRef.current
    const content = fitRef.current
    if (!page || !content) return
    const measure = () => {
      const pageWidth = page.clientWidth
      const pageHeight = page.clientHeight
      if (pageWidth < 10 || pageHeight < 10) return
      const previous = {
        transform: content.style.transform,
        width: content.style.width,
        minHeight: content.style.minHeight,
      }
      const heightAt = (nextScale: number) => {
        content.style.transform = 'none'
        content.style.minHeight = '0px'
        content.style.width = `${pageWidth / nextScale}px`
        return content.scrollHeight
      }
      let next = 1
      if (heightAt(1) > pageHeight - 1) {
        let low = 0.2
        let high = 1
        for (let step = 0; step < 12; step += 1) {
          const mid = (low + high) / 2
          if (heightAt(mid) * mid <= pageHeight - 1) low = mid
          else high = mid
        }
        next = low
      }
      content.style.transform = previous.transform
      content.style.width = previous.width
      content.style.minHeight = previous.minHeight
      const rounded = Math.floor(next * 1000) / 1000
      setFitScale((current) => (Math.abs(current - rounded) < 0.005 ? current : rounded))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(page)
    const images = Array.from(content.querySelectorAll('img'))
    images.forEach((image) => image.addEventListener('load', measure))
    return () => {
      observer.disconnect()
      images.forEach((image) => image.removeEventListener('load', measure))
    }
  }, [doc, mobilePane, previewRef, status, totals])

  return (
    <div ref={frameRef} className="preview-frame min-w-0 overflow-hidden rounded-xl bg-gradient-to-b from-brand-line/50 to-brand-ice p-3 print:bg-transparent print:p-0 dark:from-white/5 dark:to-transparent">
      <div className="preview-scaler origin-top-left" style={{ width: '210mm', height: frameHeight, transform: `scale(${scale})` }}>
        <article
          ref={previewRef}
          id="document-sheet"
          className="h-[297mm] w-[210mm] overflow-hidden bg-white shadow-card print:shadow-none"
        >
          <div
            ref={fitRef}
            data-sheet-fit=""
            className="flex flex-col bg-white text-[13px] text-brand-midnight"
            style={{
              width: fitScale < 1 ? `${100 / fitScale}%` : '210mm',
              minHeight: fitScale < 1 ? `${100 / fitScale}%` : '297mm',
              transform: fitScale < 1 ? `scale(${fitScale})` : undefined,
              transformOrigin: 'top left',
              fontFamily: 'Inter, Segoe UI, sans-serif',
            }}
          >
          <header className="bg-gradient-to-r from-brand-navy to-brand-primary px-8 py-6 text-white">
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0">
                <Logo className="h-24 w-auto max-w-[280px] object-contain object-left" />
                <Tagline textClassName="mt-2 text-xs text-white/80" imageClassName="mt-2 h-7 max-w-[220px] object-contain object-left" />
              </div>
              <div className="text-right text-[11px] leading-5 text-white/90">
                {company.phones.map((phone) => (
                  <p key={phone}>{phone}</p>
                ))}
                <p>{company.email}</p>
              </div>
            </div>
          </header>
          <div className="h-1 bg-gradient-to-r from-brand-sky via-brand-primary to-brand-teal" />
          <div className="flex-1 px-8 py-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold uppercase tracking-[0.14em] text-brand-navy">{DOC_LABEL[doc.type]}</h1>
                <p className="mt-1 text-sm font-semibold text-brand-primary">{number}</p>
              </div>
              <StatusBadge status={status} />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-primary">
                  {doc.type === 'quotation' ? 'Prepared for' : 'Bill to'}
                </p>
                <p className={`mt-2 text-base font-semibold ${doc.customer.name.trim() ? '' : 'text-brand-slate/50'}`}>
                  {doc.customer.name.trim() || 'Customer name'}
                </p>
                {doc.customer.address.trim() ? <p className="mt-1 whitespace-pre-wrap text-[12px] leading-5">{doc.customer.address}</p> : null}
                {doc.customer.phone.trim() ? <p className="mt-1 text-[12px]">{doc.customer.phone}</p> : null}
                {doc.customer.email.trim() ? <p className="text-[12px]">{doc.customer.email}</p> : null}
                {doc.customer.tpin.trim() ? <p className="mt-1 text-[12px]">TPIN: {doc.customer.tpin}</p> : null}
              </div>
              <div className="text-right text-[12px] leading-6">
                <p>
                  <span className="text-brand-slate">Issue date </span>
                  <span className="font-semibold">{formatDisplayDate(doc.issueDate)}</span>
                </p>
                {doc.type === 'invoice' ? (
                  <p>
                    <span className="text-brand-slate">Due date </span>
                    <span className="font-semibold">{formatDisplayDate(doc.dueDate)}</span>
                  </p>
                ) : null}
                {doc.type === 'quotation' ? (
                  <p>
                    <span className="text-brand-slate">Valid until </span>
                    <span className="font-semibold">{formatDisplayDate(addDaysISO(doc.issueDate, doc.validityDays))}</span>
                  </p>
                ) : null}
                <p className="text-[11px] uppercase tracking-wide text-brand-slate">Currency: {company.currency.code}</p>
              </div>
            </div>

            <table className="mt-6 w-full table-fixed border-collapse text-[11px]">
              <colgroup>
                <col style={{ width: '6%' }} />
                <col style={{ width: '34%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead>
                <tr className="bg-brand-navy text-left text-white">
                  <th className="px-2 py-2 font-semibold">#</th>
                  <th className="px-2 py-2 font-semibold">Description</th>
                  <th className="px-2 py-2 text-right font-semibold">Qty</th>
                  <th className="px-2 py-2 font-semibold">Unit</th>
                  <th className="px-2 py-2 text-right font-semibold">Price</th>
                  <th className="px-2 py-2 text-right font-semibold">Disc.</th>
                  <th className="px-2 py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item, index) => (
                  <tr key={item.id} className={`avoid-break ${index % 2 === 0 ? 'bg-white' : 'bg-brand-ice'}`}>
                    <td className="px-2 py-2">{index + 1}</td>
                    <td className="px-2 py-2 break-words">
                      {item.description.trim() || <span className="text-brand-slate/50">Item description</span>}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatQty(item.qty)}</td>
                    <td className="px-2 py-2">{item.unit || 'pcs'}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatMoney(item.unitPrice)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatMoney(item.discount)}</td>
                    <td className="px-2 py-2 text-right font-medium tabular-nums">{formatMoney(lineAmount(item))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex justify-end">
              <dl className="w-full max-w-[260px] space-y-1 text-[12px]">
                <MoneyRow label="Subtotal" value={formatMoney(totals.subtotal)} />
                <MoneyRow label="Discount" value={totals.discount > 0 ? `-${formatMoney(totals.discount)}` : formatMoney(0)} />
                <MoneyRow label={doc.vatEnabled ? `VAT ${doc.vatRate}%` : 'VAT'} value={formatMoney(totals.vat)} />
                <div className="mt-1 flex justify-between rounded-lg bg-brand-navy px-3 py-2 text-sm font-semibold text-white">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatMoney(totals.total)}</dd>
                </div>
                <MoneyRow label="Amount paid" value={formatMoney(totals.amountPaid)} />
                <div className={`flex justify-between font-semibold ${status === 'overdue' ? 'text-red-600' : 'text-brand-primary'}`}>
                  <dt>Balance due</dt>
                  <dd className="tabular-nums">{formatMoney(totals.balance)}</dd>
                </div>
              </dl>
            </div>

            <div className="avoid-break mt-4 rounded-lg bg-brand-ice px-3 py-2 text-[12px] leading-5">
              <span className="font-semibold text-brand-navy">Amount in words: </span>
              <span id="amount-in-words">{amountInWords(totals.total)}</span>
            </div>

            <div className="avoid-break mt-4 text-[12px] leading-5">
              <p>
                <span className="font-semibold text-brand-navy">Payment method: </span>
                {paymentMethodLabel(doc.paymentMethod)}
              </p>
              {doc.paymentReference.trim() ? (
                <p>
                  <span className="font-semibold text-brand-navy">Reference: </span>
                  {doc.paymentReference}
                </p>
              ) : null}
            </div>

            {doc.paymentDetails.trim() ? (
              <div className="avoid-break mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-primary">Payment details</p>
                <p className="mt-1 whitespace-pre-wrap text-[12px] leading-5">{doc.paymentDetails}</p>
              </div>
            ) : null}
            {doc.notes.trim() ? (
              <div className="avoid-break mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-primary">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-[12px] leading-5">{doc.notes}</p>
              </div>
            ) : null}
            {doc.terms.trim() ? (
              <div className="avoid-break mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-primary">Terms and conditions</p>
                <p className="mt-1 whitespace-pre-wrap text-[12px] leading-5">{doc.terms}</p>
              </div>
            ) : null}

            <div className="avoid-break mt-8 grid grid-cols-2 gap-8">
              <div>
                <div className="h-16 border-b border-dashed border-brand-slate/40" />
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-slate">{signLabel}</p>
              </div>
              <div className="flex h-36 items-center justify-center">
                {doc.stampApplied && status === 'paid' ? (
                  <img
                    id="paid-stamp"
                    src={company.stamp}
                    alt="Paid"
                    className="h-32 w-32 object-contain"
                    draggable={false}
                  />
                ) : null}
              </div>
            </div>
          </div>
          <footer className="mt-auto border-t border-brand-line px-8 py-4 text-center">
            <p className="text-sm font-semibold text-brand-navy">Thank you for your business</p>
            <p className="mt-1 text-[11px] text-brand-slate">
              {company.name} · {company.phones.join(' · ')} · {company.email}
            </p>
          </footer>
          </div>
        </article>
      </div>
    </div>
  )
}

function MoneyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between px-3">
      <dt className="text-brand-slate">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
