import { useEffect, useMemo, useRef, useState } from 'react'
import { builtInTemplates, DOC_LABEL } from '../config/defaults.ts'
import { commitNumber, peekNumber } from '../services/numbering.ts'
import { persistStore, loadStore, THEME_KEY, upsertCatalog, upsertCustomer, upsertDocument } from '../services/storage.ts'
import type { DocRecord, DocType, Party, Payment, PaymentMethod, StoreShape, TextTemplate } from '../types.ts'
import { calculate } from '../utils/calculations.ts'
import { createDocument, isDirty, normalizeReceipt, prepareDocument } from '../utils/document.ts'
import { uid } from '../utils/id.ts'
import { exportPdf } from '../utils/pdf.ts'
import { documentSummary, mailtoUrl, pdfFilename, shareSubject, whatsAppUrl } from '../utils/share.ts'
import { deriveStatus } from '../utils/status.ts'
import { fieldId, validateDocument } from '../utils/validate.ts'

export type ToastTone = 'success' | 'error' | 'info'

export type ToastMessage = {
  id: string
  message: string
  tone: ToastTone
}

export type PendingAction =
  | { kind: 'new' }
  | { kind: 'open'; id: string }
  | { kind: 'delete-template'; id: string }

function readInitial(): { store: StoreShape; doc: DocRecord } {
  const store = loadStore()
  return { store, doc: store.draft ?? createDocument('invoice', store.settings) }
}

export function useEditorState() {
  const [initial] = useState(readInitial)
  const [store, setStore] = useState(initial.store)
  const [doc, setDoc] = useState(initial.doc)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark'
    } catch {
      return false
    }
  })
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const previewRef = useRef<HTMLElement | null>(null)
  const storeRef = useRef(store)
  const docRef = useRef(doc)
  const pendingRef = useRef(pending)
  const numbersByType = useRef<Partial<Record<DocType, string>>>({})
  const paymentsBackup = useRef<Payment[] | null>(null)
  const actionsRef = useRef({ save, requestNew, printDoc, downloadPdf })

  storeRef.current = store
  docRef.current = doc
  pendingRef.current = pending

  const totals = useMemo(() => calculate(doc), [doc])
  const status = useMemo(() => deriveStatus(doc, totals), [doc, totals])
  const dirty = useMemo(() => isDirty(doc, store), [doc, store])
  const templates = useMemo(() => [...builtInTemplates, ...store.templates], [store.templates])
  const suggestedNumber = peekNumber(store.settings, doc.type)

  function pushToast(message: string, tone: ToastTone = 'success') {
    const id = uid()
    setToasts((current) => [...current, { id, message, tone }].slice(-3))
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
    }, 4200)
  }

  function dismissToast(id: string) {
    setToasts((current) => current.filter((item) => item.id !== id))
  }

  function edit(recipe: (current: DocRecord) => DocRecord) {
    setErrors({})
    setDoc((current) => normalizeReceipt(recipe(current)))
  }

  function update(patch: Partial<DocRecord>) {
    edit((current) => ({ ...current, ...patch }))
  }

  function updateCustomer(patch: Partial<Party>) {
    edit((current) => ({
      ...current,
      customerId: patch.name !== undefined && patch.name !== current.customer.name ? null : current.customerId,
      customer: { ...current.customer, ...patch },
    }))
  }

  function selectCustomer(id: string) {
    const customer = storeRef.current.customers.find((item) => item.id === id)
    if (!customer) return
    edit((current) => ({
      ...current,
      customerId: customer.id,
      customer: {
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        tpin: customer.tpin,
      },
    }))
  }

  function setType(type: DocType) {
    setErrors({})
    setDoc((prev) => {
      if (prev.type === type) return prev
      numbersByType.current[prev.type] = prev.number
      const settings = storeRef.current.settings
      const persisted = storeRef.current.documents.find((item) => item.id === prev.id)
      const remembered = numbersByType.current[type]
      const number = remembered ?? (persisted?.type === type ? persisted.number : peekNumber(settings, type))
      const terms = prev.terms.trim() === settings.defaultTerms[prev.type].trim() ? settings.defaultTerms[type] : prev.terms
      let payments = prev.payments
      if (type === 'receipt' && prev.type !== 'receipt') {
        paymentsBackup.current = prev.payments
        payments = []
      } else if (type !== 'receipt' && prev.type === 'receipt') {
        payments = paymentsBackup.current ?? []
      }
      return normalizeReceipt({ ...prev, type, number, terms, payments })
    })
  }

  function addItem() {
    edit((current) => ({ ...current, items: [...current.items, { id: uid(), description: '', qty: 1, unit: 'pcs', unitPrice: 0, discount: 0 }] }))
  }

  function updateItem(id: string, patch: Partial<DocRecord['items'][number]>) {
    edit((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }))
  }

  function removeItem(id: string) {
    edit((current) => {
      if (current.items.length === 1) {
        return { ...current, items: [{ id: uid(), description: '', qty: 1, unit: 'pcs', unitPrice: 0, discount: 0 }] }
      }
      return { ...current, items: current.items.filter((item) => item.id !== id) }
    })
  }

  function moveItem(id: string, direction: -1 | 1) {
    edit((current) => {
      const index = current.items.findIndex((item) => item.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.items.length) return current
      const items = current.items.slice()
      const [row] = items.splice(index, 1)
      if (!row) return current
      items.splice(target, 0, row)
      return { ...current, items }
    })
  }

  function setAmountPaid(amount: number) {
    const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0
    edit((current) => ({
      ...current,
      payments:
        safe > 0
          ? [
              {
                id: current.payments[0]?.id ?? uid(),
                date: current.issueDate,
                amount: safe,
                method: current.paymentMethod,
                reference: current.paymentReference,
                receiptId: current.payments[0]?.receiptId ?? null,
              },
            ]
          : [],
    }))
  }

  function setPaymentMethod(method: PaymentMethod) {
    edit((current) => ({
      ...current,
      paymentMethod: method,
      payments: current.payments.map((payment) => ({ ...payment, method })),
    }))
  }

  function setPaymentReference(reference: string) {
    edit((current) => ({
      ...current,
      paymentReference: reference,
      payments: current.payments.map((payment) => ({ ...payment, reference })),
    }))
  }

  function toggleAccepted() {
    edit((current) => ({ ...current, accepted: !current.accepted }))
  }

  function useNextNumber() {
    edit((current) => ({ ...current, number: peekNumber(storeRef.current.settings, current.type) }))
  }

  function applyTemplate(id: string) {
    const template = [...builtInTemplates, ...storeRef.current.templates].find((item) => item.id === id)
    if (!template) return
    edit((current) => ({ ...current, [template.kind]: template.body }))
  }

  function saveTemplate(kind: TextTemplate['kind'], name: string): boolean {
    const trimmed = name.trim()
    const body = (kind === 'notes' ? docRef.current.notes : docRef.current.terms).trim()
    if (!trimmed) {
      pushToast('Name the template first.', 'error')
      return false
    }
    if (!body) {
      pushToast('Write some text before saving it as a template.', 'error')
      return false
    }
    const existing = storeRef.current.templates.find((item) => item.kind === kind && item.name.toLowerCase() === trimmed.toLowerCase())
    const template: TextTemplate = { id: existing?.id ?? uid(), kind, name: trimmed, body }
    const nextTemplates = existing
      ? storeRef.current.templates.map((item) => (item.id === existing.id ? template : item))
      : [template, ...storeRef.current.templates]
    if (!writeStore({ ...storeRef.current, templates: nextTemplates })) return false
    pushToast(existing ? 'Template updated.' : 'Template saved.')
    return true
  }

  function writeStore(next: StoreShape): boolean {
    storeRef.current = next
    setStore(next)
    try {
      persistStore(next)
      return true
    } catch {
      pushToast('Could not save on this device. Storage may be full.', 'error')
      return false
    }
  }

  function save(options?: { silent?: boolean }): boolean {
    const currentDoc = docRef.current
    const currentStore = storeRef.current
    const nextErrors = validateDocument(currentDoc, currentStore)
    setErrors(nextErrors)
    const firstError = Object.keys(nextErrors)[0]
    if (firstError) {
      setMobilePane('edit')
      pushToast('Please fix the highlighted fields.', 'error')
      const element = document.getElementById(fieldId(firstError))
      element?.focus()
      element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return false
    }
    const prepared = prepareDocument(currentDoc)
    const linked = upsertCustomer(currentStore.customers, prepared.customer, prepared.customerId)
    const storedDoc = { ...prepared, customerId: linked.customerId }
    const nextStore: StoreShape = {
      ...currentStore,
      settings: commitNumber(currentStore.settings, storedDoc.type, storedDoc.number),
      documents: upsertDocument(currentStore.documents, storedDoc),
      customers: linked.customers,
      catalog: upsertCatalog(currentStore.catalog, storedDoc.items),
      draft: storedDoc,
    }
    try {
      persistStore(nextStore)
    } catch {
      pushToast('Could not save on this device. Storage may be full.', 'error')
      return false
    }
    storeRef.current = nextStore
    docRef.current = storedDoc
    setStore(nextStore)
    setDoc(storedDoc)
    if (!options?.silent) pushToast(`${DOC_LABEL[storedDoc.type]} ${storedDoc.number} saved on this device.`)
    return true
  }

  function loadDocument(nextDoc: DocRecord) {
    numbersByType.current = {}
    paymentsBackup.current = null
    setErrors({})
    setMobilePane('edit')
    docRef.current = nextDoc
    setDoc(nextDoc)
    const nextStore = { ...storeRef.current, draft: nextDoc }
    storeRef.current = nextStore
    setStore(nextStore)
    try {
      persistStore(nextStore)
    } catch {
      pushToast('Could not keep this draft on the device.', 'error')
    }
  }

  function startNew() {
    const created = createDocument(docRef.current.type, storeRef.current.settings)
    loadDocument(created)
    pushToast(`New ${DOC_LABEL[created.type].toLowerCase()} started.`, 'info')
  }

  function requestNew() {
    if (isDirty(docRef.current, storeRef.current)) {
      setPending({ kind: 'new' })
      return
    }
    startNew()
  }

  function openSaved(id: string) {
    if (id === docRef.current.id) return
    const found = storeRef.current.documents.find((item) => item.id === id)
    if (!found) return
    if (isDirty(docRef.current, storeRef.current)) {
      setPending({ kind: 'open', id })
      return
    }
    loadDocument(found)
  }

  function cancelPending() {
    setPending(null)
  }

  function saveAndContinue() {
    const action = pending
    if (!action || action.kind === 'delete-template') return
    if (!save({ silent: true })) return
    setPending(null)
    if (action.kind === 'new') startNew()
    else {
      const found = storeRef.current.documents.find((item) => item.id === action.id)
      if (found) loadDocument(found)
    }
  }

  function discardPending() {
    const action = pending
    setPending(null)
    if (!action || action.kind === 'delete-template') return
    if (action.kind === 'new') startNew()
    else {
      const found = storeRef.current.documents.find((item) => item.id === action.id)
      if (found) loadDocument(found)
    }
  }

  function requestDeleteTemplate(id: string) {
    if (!storeRef.current.templates.some((item) => item.id === id)) return
    setPending({ kind: 'delete-template', id })
  }

  function confirmDeleteTemplate() {
    if (pending?.kind !== 'delete-template') return
    const nextTemplates = storeRef.current.templates.filter((item) => item.id !== pending.id)
    if (!writeStore({ ...storeRef.current, templates: nextTemplates })) return
    setPending(null)
    pushToast('Template deleted.')
  }

  function printDoc() {
    window.print()
  }

  async function downloadPdf() {
    if (!save({ silent: true })) return
    const sheet = previewRef.current
    if (!sheet) {
      pushToast('The preview is not ready yet.', 'error')
      return
    }
    setPdfBusy(true)
    try {
      await exportPdf(sheet, docRef.current.number)
      pushToast(`Downloaded ${pdfFilename(docRef.current.number)}.`)
    } catch {
      pushToast('Could not create the PDF. Use Print instead.', 'error')
    } finally {
      setPdfBusy(false)
    }
  }

  function shareWhatsApp() {
    const current = docRef.current
    const nextTotals = calculate(current)
    const url = whatsAppUrl(current.customer.phone, documentSummary(current, nextTotals, deriveStatus(current, nextTotals)))
    const opened = window.open(url, '_blank', 'noopener,noreferrer')
    if (!opened) pushToast('Allow pop-ups to share on WhatsApp.', 'error')
  }

  function shareEmail() {
    const current = docRef.current
    const nextTotals = calculate(current)
    window.location.href = mailtoUrl(
      current.customer.email.trim(),
      shareSubject(current),
      documentSummary(current, nextTotals, deriveStatus(current, nextTotals)),
    )
  }

  actionsRef.current = { save, requestNew, printDoc, downloadPdf }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        actionsRef.current.save()
      } else if (key === 'p') {
        event.preventDefault()
        actionsRef.current.printDoc()
      } else if (key === 'n') {
        event.preventDefault()
        if (pendingRef.current) return
        actionsRef.current.requestNew()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
    } catch {
      // The theme still applies for this visit.
    }
  }, [dark])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const current = storeRef.current
      const draft = docRef.current
      if (current.draft && JSON.stringify(current.draft) === JSON.stringify(draft)) return
      const next = { ...current, draft }
      storeRef.current = next
      setStore(next)
      try {
        persistStore(next)
      } catch {
        // Explicit save reports storage errors.
      }
    }, 400)
    return () => window.clearTimeout(handle)
  }, [doc])

  useEffect(() => {
    const persistDraft = () => {
      try {
        persistStore({ ...storeRef.current, draft: docRef.current })
      } catch {
        // The browser is closing.
      }
    }
    window.addEventListener('pagehide', persistDraft)
    return () => window.removeEventListener('pagehide', persistDraft)
  }, [])

  return {
    doc,
    documents: store.documents,
    customers: store.customers,
    catalog: store.catalog,
    templates,
    userTemplates: store.templates,
    totals,
    status,
    errors,
    dirty,
    dark,
    mobilePane,
    pdfBusy,
    pending,
    previewRef,
    toasts,
    suggestedNumber,
    toggleDark: () => setDark((value) => !value),
    setMobilePane,
    setType,
    update,
    updateCustomer,
    selectCustomer,
    addItem,
    updateItem,
    removeItem,
    moveItem,
    setAmountPaid,
    setPaymentMethod,
    setPaymentReference,
    toggleAccepted,
    applyTemplate,
    saveTemplate,
    requestDeleteTemplate,
    save,
    requestNew,
    openSaved,
    cancelPending,
    saveAndContinue,
    discardPending,
    confirmDeleteTemplate,
    downloadPdf,
    printDoc,
    shareWhatsApp,
    shareEmail,
    dismissToast,
    useNextNumber,
  }
}

export type EditorApi = ReturnType<typeof useEditorState>
