import { Download, FilePlus2, Loader2, Mail, MessageCircle, Printer, Save } from 'lucide-react'
import { useEditor } from '../editor-context.ts'

export function ActionBar() {
  const { save, requestNew, downloadPdf, printDoc, shareWhatsApp, shareEmail, pdfBusy } = useEditor()
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-brand-line bg-white/95 px-3 py-3 shadow-[0_-8px_24px_-16px_rgba(12,12,84,0.55)] backdrop-blur dark:border-white/10 dark:bg-[#101028]/95">
      <div className="mx-auto flex max-w-[1440px] gap-2 overflow-x-auto">
        <button type="button" className="btn btn-secondary shrink-0" title="New (Ctrl+N)" onClick={requestNew}>
          <FilePlus2 className="h-4 w-4" />
          New
        </button>
        <button type="button" className="btn btn-primary shrink-0" title="Save (Ctrl+S)" onClick={() => save()}>
          <Save className="h-4 w-4" />
          Save
        </button>
        <button type="button" className="btn btn-secondary shrink-0" disabled={pdfBusy} aria-busy={pdfBusy} onClick={() => void downloadPdf()}>
          {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {pdfBusy ? 'Preparing…' : 'PDF'}
        </button>
        <button type="button" className="btn btn-secondary shrink-0" title="Print (Ctrl+P)" onClick={printDoc}>
          <Printer className="h-4 w-4" />
          Print
        </button>
        <button type="button" className="btn btn-secondary shrink-0" onClick={shareWhatsApp}>
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </button>
        <button type="button" className="btn btn-secondary shrink-0" onClick={shareEmail}>
          <Mail className="h-4 w-4" />
          Email
        </button>
      </div>
    </div>
  )
}
