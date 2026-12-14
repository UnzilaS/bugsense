import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

/**
 * Badge: compact label for status, type, priority and counts.
 * Tinted variants keep text readable on both themes (10–14% fill + tuned fg).
 */
const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border px-1.5 text-caption font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/14 text-[color-mix(in_oklab,var(--primary),var(--foreground)_25%)]",
        neutral: "border-border bg-muted text-muted-foreground",
        outline: "border-border bg-transparent text-foreground",
        info: "border-transparent bg-info/12 text-info-foreground",
        success: "border-transparent bg-success/12 text-success-foreground",
        warning: "border-transparent bg-warning/14 text-warning-foreground",
        danger: "border-transparent bg-danger/12 text-danger-foreground",
        solid: "border-transparent bg-primary text-primary-foreground",
        // shadcn compatibility aliases
        secondary: "border-border bg-muted text-muted-foreground",
        destructive: "border-transparent bg-danger/12 text-danger-foreground",
        ghost: "border-transparent text-muted-foreground hover:bg-accent",
        link: "border-transparent text-primary underline-offset-4 hover:underline",
      },
      shape: {
        default: "",
        pill: "rounded-full px-2",
      },
    },
    defaultVariants: {
      variant: "neutral",
      shape: "default",
    },
  }
)

function Badge({
  className,
  variant = "neutral",
  shape,
  dot = false,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean; dot?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant, shape }), className)}
      {...props}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </Comp>
  )
}

export { Badge, badgeVariants }
