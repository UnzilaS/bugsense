import type { Metadata, Viewport } from "next"
import { Inter, Geist, JetBrains_Mono } from "next/font/google"
import { ClerkProvider } from "@clerk/nextjs"
import { Providers } from "@/components/providers"
import "./globals.css"

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" })
const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" })
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" })

export const metadata: Metadata = {
  title: { default: "BugSense", template: "%s · BugSense" },
  description: "Understand. Test. Detect. Improve. AI-powered QA lifecycle platform.",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B0D12" },
    { media: "(prefers-color-scheme: light)", color: "#F7F8FB" },
  ],
}

// Clerk runs only when both keys are set; otherwise the development login is used.
const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY)

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${geist.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {clerkEnabled ? (
          <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/sign-in">
            <Providers clerkEnabled>{children}</Providers>
          </ClerkProvider>
        ) : (
          <Providers clerkEnabled={false}>{children}</Providers>
        )}
      </body>
    </html>
  )
}
