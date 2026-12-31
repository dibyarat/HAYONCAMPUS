import { createContext, useContext } from 'react'
import type { Post } from '../types.ts'
import type { ReportTarget } from './ReportModal.tsx'

export type ComposeMode =
  | { kind: 'new' }
  | { kind: 'reply'; post: Post }
  | { kind: 'quote'; post: Post }

export type AppModalsContextValue = {
  openCompose: (mode?: ComposeMode) => void
  openReport: (target: ReportTarget) => void
}

export const AppModalsContext = createContext<AppModalsContextValue | null>(null)

export function useAppModals(): AppModalsContextValue {
  const ctx = useContext(AppModalsContext)
  if (!ctx) throw new Error('useAppModals must be used within AppShell')
  return ctx
}
