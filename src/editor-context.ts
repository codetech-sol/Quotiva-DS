import { useContext } from 'react'
import { createContext } from 'react'
import type { EditorApi } from './hooks/useEditor.ts'

export const EditorContext = createContext<EditorApi | null>(null)

export function useEditor(): EditorApi {
  const value = useContext(EditorContext)
  if (!value) throw new Error('useEditor must be used within the editor')
  return value
}
