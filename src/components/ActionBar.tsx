import { Download, FilePlus2, Loader2, Mail, MessageCircle, Printer, Save } from 'lucide-react'
import { useEditor } from '../editor-context.ts'

export function ActionBar() {
  const { doc, save, requestNew, downloadPdf, printDoc, shareWhatsApp, shareEmail, pdfBusy } = useEditor()
  return (
    <div className="no-print hidden flex-wrap gap-2 md:flex">
      <button type="button" className="btn btn-secondary" title="New (Ctrl+N)" onClick={requestNew}>
        <FilePlus2 className="h-4 w-4" />
        New
      </button>
      <button type="button" className="btn btn-primary" title="Save (Ctrl+S)" disabled={pdfBusy || doc.persisted} onClick={() => void save()}>
        <Save className="h-4 w-4" />
        Save
      </button>
      <button type="button" className="btn btn-secondary" disabled={pdfBusy} aria-busy={pdfBusy} onClick={() => void downloadPdf()}>
        {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {pdfBusy ? 'Preparing…' : 'PDF'}
      </button>
      <button type="button" className="btn btn-secondary" title="Print (Ctrl+P)" onClick={() => void printDoc()}>
        <Printer className="h-4 w-4" />
        Print
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => void shareWhatsApp()}>
        <MessageCircle className="h-4 w-4" />
        WhatsApp
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => void shareEmail()}>
        <Mail className="h-4 w-4" />
        Email
      </button>
    </div>
  )
}
