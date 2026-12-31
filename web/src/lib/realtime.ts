import { useEffect, useRef } from 'react'
import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { queryKeys } from './queryKeys.ts'
import { useToast } from './toastContext.ts'
import type { Message, Notification, Page, WsEvent } from '../types.ts'

function getWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL?.trim()
  if (configured) return configured
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/api/ws`
}

function describeNotification(n: Notification): string {
  const actor = `@${n.actor.handle}`
  switch (n.kind) {
    case 'like':
      return `${actor} liked your post`
    case 'reply':
      return `${actor} replied to your post`
    case 'repost':
      return `${actor} reposted your post`
    case 'quote':
      return `${actor} quoted your post`
    case 'follow':
      return `${actor} followed you`
    case 'mention':
      return `${actor} mentioned you`
  }
}

export function useRealtime(enabled: boolean) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const toastRef = useRef(toast)
  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  useEffect(() => {
    if (!enabled) return

    let disposed = false
    let ws: WebSocket | null = null
    let reconnectTimer: number | null = null
    let attempt = 0
    let hasConnectedOnce = false

    const connect = () => {
      if (disposed) return
      try {
        ws = new WebSocket(getWsUrl())
      } catch {
        scheduleReconnect()
        return
      }

      ws.onopen = () => {
        attempt = 0
        if (hasConnectedOnce) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotifications })
          void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessages })
        }
        hasConnectedOnce = true
      }

      ws.onmessage = (event) => {
        let parsed: WsEvent
        try {
          parsed = JSON.parse(String(event.data)) as WsEvent
        } catch {
          return
        }

        if (parsed.type === 'notification') {
          void queryClient.invalidateQueries({ queryKey: queryKeys.notifications })
          void queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotifications })
          toastRef.current.info(describeNotification(parsed.notification))
        } else if (parsed.type === 'message') {
          const msg = parsed.message
          queryClient.setQueryData<InfiniteData<Page<Message>>>(
            queryKeys.messages(msg.conversationId),
            (old) => {
              if (!old) return old
              const exists = old.pages.some((p) => p.items.some((m) => m.id === msg.id))
              if (exists) return old
              const [first, ...rest] = old.pages
              if (!first) return old
              return {
                ...old,
                pages: [{ ...first, items: [msg, ...first.items] }, ...rest],
              }
            },
          )
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
          void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessages })
        }
      }

      ws.onclose = () => {
        ws = null
        if (!disposed) {
          scheduleReconnect()
        }
      }

      ws.onerror = () => {
        ws?.close()
      }
    }

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== null) return
      const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5))
      attempt += 1
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null
        connect()
      }, delay)
    }

    connect()

    return () => {
      disposed = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, [enabled, queryClient])
}
