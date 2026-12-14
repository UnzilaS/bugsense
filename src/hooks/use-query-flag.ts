"use client"

import * as React from "react"

/**
 * Reads a query param once on mount (e.g. ?new=1 from the command palette) and
 * strips it from the URL. Avoids useSearchParams, which needs a Suspense
 * boundary under Cache Components.
 */
export function useQueryFlag(name: string): [string | null, (v: string | null) => void] {
  const [value, setValue] = React.useState<string | null>(null)
  React.useEffect(() => {
    const url = new URL(window.location.href)
    const v = url.searchParams.get(name)
    if (v !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(v)
      url.searchParams.delete(name)
      window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash)
    }
  }, [name])
  return [value, setValue]
}
