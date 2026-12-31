import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'

export function VerifyReturnPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [statusText, setStatusText] = useState('Confirming your student verification...')

  useEffect(() => {
    let cancelled = false

    const poll = async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        if (cancelled) return
        try {
          const v = await api.refreshVerification()
          queryClient.setQueryData(queryKeys.verification, v)
          if (v.status === 'success') {
            const me = await api.getMe()
            queryClient.setQueryData(queryKeys.me, me)
            if (!cancelled) {
              toast.success('Student status verified! Welcome to HayonCampus.')
              navigate('/home', { replace: true })
            }
            return
          }
          if (v.status === 'rejected' || v.status === 'error') {
            if (!cancelled) {
              toast.error('Student verification was not approved.')
              navigate('/verify-student', { replace: true })
            }
            return
          }
          setStatusText('Still waiting on SheerID confirmation...')
        } catch {
          // ignore transient poll error and retry
        }
        await new Promise((r) => window.setTimeout(r, 1200))
      }

      if (!cancelled) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.me })
        navigate('/verify-student', { replace: true })
      }
    }

    void poll()
    return () => {
      cancelled = true
    }
  }, [navigate, queryClient, toast])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'var(--color-btn-primary)' }} aria-label="Checking verification" />
      <p className="text-sm font-medium">{statusText}</p>
    </div>
  )
}
