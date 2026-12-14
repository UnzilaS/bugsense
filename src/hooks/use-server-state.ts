"use client"

import * as React from "react"

/**
 * Local, optimistic copy of server data. When the server component re-renders with
 * fresh data (after router.refresh() or navigation), the local copy is replaced.
 */
export function useServerState<T>(initial: T) {
  const [value, setValue] = React.useState(initial)
  const [seen, setSeen] = React.useState(initial)
  if (initial !== seen) {
    setSeen(initial)
    setValue(initial)
  }
  return [value, setValue] as const
}
