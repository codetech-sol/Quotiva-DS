import { Download, Loader2, MessageCircle, X } from 'lucide-react'
import { useEditor } from '../editor-context.ts'

export function PreviewSheetBar({ open, landscape, onClose }: { open: boolean; landscape: boolean; onClose: () => void }) {
  const { downloadPdf, shareWhatsApp, pdfBusy } = useEditor()
  if (!open) return null
  return (
    <div className={`no-print flex items-center gap-2 border-b border-brand-line bg-white px-3 dark:border-white/10 dark:bg-[#101028] lg:hidden ${landscape ? 'py-1' : 'py-2'}`}>
      <button type="button" className="btn-ghost" aria-label="Close preview" onClick={onClose}>
        <X className="h-5 w-5" />
      </button>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-brand-navy dark:text-white">Preview</p>
      <button type="button" className="btn btn-secondary px-3" disabled={pdfBusy} onClick={() => void downloadPdf()}>
        {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        PDF
      </button>
      <button type="button" className="btn btn-primary px-3" onClick={() => void shareWhatsApp()}>
        <MessageCircle className="h-4 w-4" />
        WhatsApp
      </button>
    </div>
  )
}
