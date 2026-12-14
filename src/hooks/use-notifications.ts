"use client"

import * as React from "react"
import { notifications as seed, type Notification } from "@/mocks/data"

/**
 * Client-only notification store backed by sample data, shared by the top-bar
 * notification center and the /notifications page. Replace with a server
 * query + realtime channel when the notifications module ships.
 */
let state: Notification[] = seed
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const notificationStore = {
  markRead(id: string, read = true) {
    state = state.map((n) => (n.id === id ? { ...n, read } : n))
    emit()
  },
  markAllRead() {
    state = state.map((n) => ({ ...n, read: true }))
    emit()
  },
  remove(ids: string[]) {
    state = state.filter((n) => !ids.includes(n.id))
    emit()
  },
  restore(items: Notification[]) {
    state = [...items, ...state].sort((a, b) => b.at.localeCompare(a.at))
    emit()
  },
}

export function useNotifications() {
  const items = React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => seed
  )
  return { items, unread: items.filter((n) => !n.read).length, ...notificationStore }
}
