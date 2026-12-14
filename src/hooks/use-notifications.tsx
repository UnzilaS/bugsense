"use client"

import * as React from "react"
import { toast } from "sonner"
import { markAllReadAction, markReadAction } from "@/modules/notifications/actions"

/** Client view of a notification (from the notifications module). */
export type AppNotification = {
  id: string
  type: "mention" | "assignment" | "defect" | "ai" | "run" | "system"
  title: string
  body: string
  at: string
  read: boolean
  actor?: string
  href: string
}

type Store = {
  items: AppNotification[]
  unread: number
  markRead: (ids: string | string[]) => void
  markAllRead: () => void
}

const NotificationsContext = React.createContext<Store | null>(null)

/**
 * Notifications for the signed-in user, loaded by the (app) layout. Marking read is
 * optimistic and rolled back if the server action fails.
 */
export function NotificationsProvider({ initial, children }: { initial: AppNotification[]; children: React.ReactNode }) {
  const [items, setItems] = React.useState(initial)
  const [seen, setSeen] = React.useState(initial)
  if (initial !== seen) {
    // The layout re-rendered with fresh server data (router.refresh / navigation).
    setSeen(initial)
    setItems(initial)
  }

  const markRead = React.useCallback((idOrIds: string | string[]) => {
    const ids = (Array.isArray(idOrIds) ? idOrIds : [idOrIds]).filter(Boolean)
    if (!ids.length) return
    let before: AppNotification[] = []
    setItems((cur) => {
      before = cur
      return cur.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))
    })
    markReadAction({ ids }).then((res) => {
      if (!res.ok) {
        setItems(before)
        toast.error("Couldn’t mark as read", { description: res.error.message })
      }
    })
  }, [])

  const markAllRead = React.useCallback(() => {
    let before: AppNotification[] = []
    setItems((cur) => {
      before = cur
      return cur.map((n) => ({ ...n, read: true }))
    })
    markAllReadAction().then((res) => {
      if (!res.ok) {
        setItems(before)
        toast.error("Couldn’t mark all as read", { description: res.error.message })
      }
    })
  }, [])

  const value = React.useMemo<Store>(
    () => ({ items, unread: items.filter((n) => !n.read).length, markRead, markAllRead }),
    [items, markRead, markAllRead]
  )
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const store = React.useContext(NotificationsContext)
  if (!store) throw new Error("useNotifications must be used inside NotificationsProvider")
  return store
}
