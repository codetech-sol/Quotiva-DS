import { EditorContext } from './editor-context.ts'
import { useEditorState } from './hooks/useEditor.ts'
import { Shell } from './components/Shell.tsx'

export default function App() {
  const editor = useEditorState()
  return (
    <EditorContext.Provider value={editor}>
      <Shell />
    </EditorContext.Provider>
  )
}
