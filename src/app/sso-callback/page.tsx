"use client"

import { useRouter } from "next/navigation"
import { HandleSSOCallback } from "@clerk/nextjs"
import { Loader2 } from "lucide-react"
import { LogoMark } from "@/components/brand/logo"

/** Google sign-in lands here, then moves on to the app, onboarding, or back to a form. */
export default function SSOCallbackPage() {
  const router = useRouter()
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
      <LogoMark className="size-10" />
      <p className="flex items-center gap-2 text-body-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Signing you in…</p>
      <HandleSSOCallback
        navigateToApp={({ session, decorateUrl }) => {
          if (session?.currentTask) return
          const url = decorateUrl("/dashboard")
          if (url.startsWith("http")) window.location.href = url
          else router.replace(url)
        }}
        navigateToSignIn={() => router.replace("/sign-in")}
        navigateToSignUp={() => router.replace("/sign-up")}
      />
    </main>
  )
}