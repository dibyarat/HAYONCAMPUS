import { createContext, useContext } from 'react'

export type ToastKind = 'info' | 'success' | 'error'

export type ToastItem = {
  id: number
  kind: ToastKind
  message: string
}

export type ToastApi = {
  show: (message: string, kind?: ToastKind) => void
  info: (message: string) => void
  success: (message: string) => void
  error: (message: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
