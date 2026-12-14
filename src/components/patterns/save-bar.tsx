"use client"

import { AnimatePresence, motion } from "motion/react"
import { Button } from "@/components/ui/button"

/** Floating bar shown while a settings form has unsaved changes. */
export function SaveBar({ dirty, saving, onSave, onReset }: { dirty: boolean; saving?: boolean; onSave: () => void; onReset: () => void }) {
  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="sticky bottom-4 z-20 mx-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-xl border border-border bg-elevated/95 px-4 py-2.5 shadow-overlay backdrop-blur"
          role="status"
        >
          <span className="text-body-sm text-muted-foreground">You have unsaved changes</span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onReset}>Discard</Button>
            <Button size="sm" loading={saving} onClick={onSave}>Save changes</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
