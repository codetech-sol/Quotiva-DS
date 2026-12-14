import { useEditor } from '../editor-context.ts'
import { ActionBar } from './ActionBar.tsx'
import { DocumentForm } from './DocumentForm.tsx'
import { DocumentPreview } from './DocumentPreview.tsx'
import { Header } from './Header.tsx'
import { Modal } from './Modal.tsx'
import { Toasts } from './Toasts.tsx'

export function Shell() {
  const editor = useEditor()
  const pending = editor.pending
  const deleting = pending?.kind === 'delete-template' ? editor.userTemplates.find((item) => item.id === pending.id) : undefined

  return (
    <div className="app-shell min-h-screen bg-gradient-to-b from-brand-ice via-white to-brand-ice pb-24 text-brand-midnight dark:from-brand-midnight dark:via-[#0c0c24] dark:to-black dark:text-white">
      <Header />
      <main className="mx-auto grid max-w-[1440px] items-start gap-6 px-4 py-4 xl:grid-cols-[minmax(0,1fr)_minmax(560px,700px)] xl:px-6">
        <div className={editor.mobilePane === 'preview' ? 'no-print hidden min-w-0 xl:block' : 'no-print min-w-0'}>
          <DocumentForm />
        </div>
        <div className={`preview-column min-w-0 ${editor.mobilePane === 'edit' ? 'hidden xl:block' : ''}`}>
          <DocumentPreview />
        </div>
      </main>
      <ActionBar />
      <Toasts />
      {editor.pending && editor.pending.kind !== 'delete-template' ? (
        <Modal
          title={editor.pending.kind === 'new' ? 'Start a new document?' : 'Open another document?'}
          onClose={editor.cancelPending}
          actions={[
            { label: 'Keep editing', tone: 'secondary', onClick: editor.cancelPending },
            { label: 'Discard changes', tone: 'danger', onClick: editor.discardPending },
            { label: 'Save and continue', tone: 'primary', onClick: editor.saveAndContinue },
          ]}
        >
          This draft has unsaved changes. Save them first, or discard the changes.
        </Modal>
      ) : null}
      {deleting ? (
        <Modal
          title="Delete this template?"
          onClose={editor.cancelPending}
          actions={[
            { label: 'Keep template', tone: 'secondary', onClick: editor.cancelPending },
            { label: 'Delete', tone: 'danger', onClick: editor.confirmDeleteTemplate },
          ]}
        >
          “{deleting.name}” will be removed from this browser. Documents that already use the text are not changed.
        </Modal>
      ) : null}
    </div>
  )
}
