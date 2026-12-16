import { Bug, FlaskConical, ShieldCheck, Sparkles } from "lucide-react"
import { Logo } from "@/components/brand/logo"

const features = [
  { icon: Sparkles, title: "AI that writes the first draft", body: "Turn requirements into reviewed test cases in minutes, not days." },
  { icon: FlaskConical, title: "Plans, runs and regression in one place", body: "Execute step by step and see coverage gaps as they appear." },
  { icon: Bug, title: "Defects that tell the whole story", body: "Every bug links back to the test, the run and the requirement." },
  { icon: ShieldCheck, title: "Roles your team already understands", body: "QA Leads, engineers, developers and viewers each see what they need." },
]

/** Split layout for sign-in, sign-up, password reset and invitations. The brand panel hides on small screens. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside
        aria-hidden
        className="relative hidden overflow-hidden border-r border-border bg-[radial-gradient(120%_80%_at_0%_0%,color-mix(in_oklab,var(--primary),transparent_78%),transparent_60%),radial-gradient(90%_70%_at_100%_100%,color-mix(in_oklab,var(--info),transparent_82%),transparent_60%)] lg:flex lg:flex-col lg:justify-between lg:p-12"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_60%_at_30%_30%,black,transparent)]"
        />
        <Logo className="relative" />
        <div className="relative flex max-w-md flex-col gap-10">
          <div className="flex flex-col gap-3">
            <p className="text-micro text-primary uppercase">AI-powered QA lifecycle</p>
            <p className="text-display text-foreground">Understand. Test. Detect. Improve.</p>
          </div>
          <ul className="flex flex-col gap-5">
            {features.map((f) => (
              <li key={f.title} className="flex gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card/70 text-primary shadow-sm backdrop-blur">
                  <f.icon className="size-4" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-body-sm font-medium text-foreground">{f.title}</span>
                  <span className="text-body-sm text-muted-foreground">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-caption text-subtle-foreground">© BugSense</p>
      </aside>
      <main className="flex min-h-dvh flex-col px-5 py-8 sm:px-10">
        <Logo className="lg:hidden" />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
        <p className="text-center text-caption text-subtle-foreground">
          Protected by Clerk. By continuing you agree to the BugSense terms and privacy policy.
        </p>
      </main>
    </div>
  )
}
