import { pdfFilename } from './share.ts'

export async function exportPdf(element: HTMLElement, number: string): Promise<void> {
  const pdf = await buildPdf(element)
  pdf.save(pdfFilename(number))
}

export async function pdfFile(element: HTMLElement, number: string): Promise<File> {
  const pdf = await buildPdf(element)
  const blob = pdf.output('blob') as Blob
  return new File([blob], pdfFilename(number), { type: 'application/pdf' })
}

async function buildPdf(element: HTMLElement) {
  await document.fonts.ready
  await waitForImages(element)
  await nextFrame()
  const host = document.createElement('div')
  host.className = 'pdf-host'
  host.style.width = 'max-content'
  host.style.overflow = 'visible'
  const clone = element.cloneNode(true) as HTMLElement
  clone.style.width = '210mm'
  clone.style.height = 'auto'
  clone.style.maxHeight = 'none'
  clone.style.overflow = 'visible'
  const fit = clone.querySelector('[data-sheet-fit]')
  const target = fit instanceof HTMLElement ? fit : clone
  target.style.transform = 'none'
  host.appendChild(clone)
  document.body.appendChild(host)
  try {
    const imported = await import('html2pdf.js')
    const html2pdf = imported.default
    const pxWidth = target.offsetWidth
    const pxHeight = Math.max(1, Math.floor((pxWidth * 297) / 210))
    target.style.width = `${pxWidth}px`
    target.style.height = `${pxHeight}px`
    target.style.minHeight = `${pxHeight}px`
    target.style.maxHeight = `${pxHeight}px`
    target.style.overflow = 'hidden'
    const options = {
      margin: 0,
      filename: 'document.pdf',
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: pxWidth,
        height: pxHeight,
        windowWidth: pxWidth,
        windowHeight: pxHeight,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
      pagebreak: { mode: [] as string[], before: [] as string[], after: [] as string[], avoid: [] as string[] },
    }
    const worker = html2pdf().set(options).from(target).toPdf()
    const pdf = await worker.get('pdf')
    while (pdf.internal.getNumberOfPages() > 1) {
      pdf.deletePage(pdf.internal.getNumberOfPages())
    }
    return pdf
  } finally {
    host.remove()
  }
}

function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'))
  return Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete) {
            resolve()
            return
          }
          image.addEventListener('load', () => resolve(), { once: true })
          image.addEventListener('error', () => resolve(), { once: true })
        }),
    ),
  ).then(() => undefined)
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}
