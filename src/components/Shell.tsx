import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider.tsx'
import { useEditor } from '../editor-context.ts'
import { useScreenSize } from '../hooks/useScreenSize.ts'
import { ActionBar } from './ActionBar.tsx'
import { SideNav, TabBar } from './AppNav.tsx'
import { DashboardView } from './DashboardView.tsx'
import { DocumentForm } from './DocumentForm.tsx'
import { DocumentPreview } from './DocumentPreview.tsx'
import { Header } from './Header.tsx'
import { HistoryView } from './HistoryView.tsx'
import { Modal } from './Modal.tsx'
import type { AppScreen } from './navigation.ts'
import { SettingsView } from './SettingsView.tsx'
import { StorageView } from './StorageView.tsx'
import { Toasts } from './Toasts.tsx'
import { PreviewSheetBar } from './PreviewSheetBar.tsx'

export function Shell() {
  const editor = useEditor()
  const { role } = useAuth()
  const isAdmin = role === 'admin'
  const { orientation, isDesktop } = useScreenSize()
  const [screen, setScreen] = useState<AppScreen>(() =>
    window.location.pathname.startsWith('/storage') && isAdmin ? 'storage' : 'create',
  )
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const pending = editor.pending
  const deleting = pending?.kind === 'delete-template' ? editor.userTemplates.find((item) => item.id === pending.id) : undefined

  useEffect(() => {
    const onPop = () => {
      const storage = window.location.pathname.startsWith('/storage')
      if (storage && !isAdmin) {
        window.history.replaceState({}, '', '/')
        setScreen('create')
        return
      }
      setScreen(storage ? 'storage' : 'create')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [isAdmin])

  const selectScreen = (next: AppScreen) => {
    if (next === 'storage' && !isAdmin) return
    const path = next === 'storage' ? '/storage' : '/'
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
    setScreen(next)
    setDrawerOpen(false)
    setPreviewOpen(false)
  }

  return (
    <div className="app-shell flex min-h-dvh flex-col overflow-x-clip bg-gradient-to-b from-brand-ice via-white to-brand-ice text-brand-midnight dark:from-brand-midnight dark:via-[#0c0c24] dark:to-black dark:text-white">
      <Header screen={screen} onPreview={() => setPreviewOpen(true)} onMenu={() => setDrawerOpen(true)} />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-start">
        <aside className={`no-print w-64 shrink-0 bg-white dark:bg-[#101028] ${drawerOpen ? 'fixed inset-y-0 left-0 z-40 flex shadow-xl max-md:hidden' : 'hidden'} lg:static lg:flex lg:shadow-none`}>
          <div className="h-full w-full overflow-y-auto border-r border-brand-line bg-white pt-[env(safe-area-inset-top)] dark:border-white/10 dark:bg-[#101028]">
            <SideClose onClose={() => setDrawerOpen(false)} />
            <SideNav screen={screen} onSelect={selectScreen} showStorage={isAdmin} />
          </div>
        </aside>
        {drawerOpen ? (
          <button type="button" className="fixed inset-0 z-30 bg-brand-midnight/40 lg:hidden" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />
        ) : null}
        <main className="min-w-0 flex-1 px-3 py-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:px-4 md:pb-8 lg:px-6">
          {screen === 'create' ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(28rem,40rem)]">
              <div className="no-print min-w-0 space-y-4">
                <ActionBar />
                <DocumentForm onPreview={() => setPreviewOpen(true)} />
              </div>
              <div aria-hidden={!isDesktop && !previewOpen ? true : undefined} className={previewOpen ? 'preview-column fixed inset-0 z-40 flex min-h-0 flex-col bg-brand-ice pt-[env(safe-area-inset-top)] dark:bg-brand-midnight lg:static lg:inset-auto lg:z-auto lg:block lg:bg-transparent lg:pt-0 lg:dark:bg-transparent' : 'preview-column preview-parked min-w-0 max-w-full overflow-hidden lg:static lg:block'}>
                <PreviewSheetBar open={previewOpen} landscape={orientation === 'landscape'} onClose={() => setPreviewOpen(false)} />
                <PinchFrame enabled={previewOpen}>
                  <DocumentPreview />
                </PinchFrame>
              </div>
            </div>
          ) : null}
          {screen === 'history' ? <HistoryView onOpen={() => selectScreen('create')} /> : null}
          {screen === 'dashboard' ? <DashboardView /> : null}
          {screen === 'settings' ? <SettingsView /> : null}
          {screen === 'storage' && isAdmin ? <StorageView /> : null}
        </main>
      </div>
      <button
        type="button"
        className={`no-print fixed right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-r from-brand-navy to-brand-primary text-white shadow-lg md:hidden ${previewOpen ? 'hidden' : ''}`}
        style={{ bottom: screen === 'create' ? 'calc(12.5rem + env(safe-area-inset-bottom))' : 'calc(4.75rem + env(safe-area-inset-bottom))' }}
        aria-label="New document"
        onClick={() => {
          selectScreen('create')
          editor.requestNew()
        }}
      >
        <Plus className="h-6 w-6" />
      </button>
      <TabBar screen={screen} onSelect={selectScreen} showStorage={isAdmin} />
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

function PinchFrame({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  const start = useRef({ dist: 0, zoom: 1 })
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!enabled) {
      zoomRef.current = 1
      setZoom(1)
    }
  }, [enabled])

  useEffect(() => {
    const element = scroller.current
    if (!element || !enabled) return
    const distance = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY)
    const startPinch = (event: TouchEvent) => {
      if (event.touches.length === 2) start.current = { dist: distance(event.touches), zoom: zoomRef.current }
    }
    const movePinch = (event: TouchEvent) => {
      if (event.touches.length !== 2 || start.current.dist === 0) return
      event.preventDefault()
      const next = Math.min(3, Math.max(1, (start.current.zoom * distance(event.touches)) / start.current.dist))
      zoomRef.current = next
      setZoom(next)
    }
    element.addEventListener('touchstart', startPinch, { passive: true })
    element.addEventListener('touchmove', movePinch, { passive: false })
    return () => {
      element.removeEventListener('touchstart', startPinch)
      element.removeEventListener('touchmove', movePinch)
    }
  }, [enabled])

  if (!enabled) return <div className="lg:contents">{children}</div>
  return (
    <div ref={scroller} className="min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:contents lg:overflow-visible lg:p-0">
      <div className="lg:contents" style={{ width: `${zoom * 100}%` }}>
        {children}
      </div>
    </div>
  )
}

function SideClose({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex justify-end p-2 lg:hidden">
      <button type="button" className="btn-ghost" aria-label="Close menu" onClick={onClose}>
        <X className="h-5 w-5" />
      </button>
    </div>
  )
}
