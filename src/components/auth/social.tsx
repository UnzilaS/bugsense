"use client"

import * as React from "react"
import { useSignIn } from "@clerk/nextjs"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { clerkMessage } from "./auth-ui"
import { safeRedirect } from "./finalize"

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1S8.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12Z" />
    </svg>
  )
}

/**
 * "Continue with Google". New people are sent through onboarding after the callback;
 * returning people land where they were going.
 */
export function SocialButtons({ mode, onError }: { mode: "sign-in" | "sign-up"; onError: (message: string) => void }) {
  const { signIn } = useSignIn()
  const [busy, setBusy] = React.useState(false)
  const go = async () => {
    setBusy(true)
    const res = await signIn.sso({
      strategy: "oauth_google",
      redirectUrl: safeRedirect(mode === "sign-up" ? "/onboarding" : "/dashboard"),
      redirectCallbackUrl: "/sso-callback",
    })
    if (res.error) {
      setBusy(false)
      onError(clerkMessage(res.error) ?? "Google sign-in failed. Try again.")
    }
  }
  return (
    <div className="flex flex-col gap-5">
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={go} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <GoogleIcon />} Continue with Google
      </Button>
      <div className="flex items-center gap-3 text-caption text-subtle-foreground">
        <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
