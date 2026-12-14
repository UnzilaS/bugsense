import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"
import { Loader2Icon } from "lucide-react"

/**
 * Button: the only clickable action primitive in BugSense.
 *
 * Variants
 *  - default   primary action, one per view
 *  - secondary raised neutral action
 *  - outline   neutral bordered action (toolbars, filters)
 *  - ghost     low-emphasis (icon buttons, table rows)
 *  - soft      brand-tinted (AI actions, "Generate")
 *  - destructive / danger  irreversible actions
 *  - link      inline text action
 */
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-(--ease-standard) outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(0_0_0/0.25)] hover:bg-[color-mix(in_oklab,var(--primary),white_10%)]",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:border-border-strong hover:bg-accent aria-expanded:bg-accent",
        outline:
          "border-border bg-transparent text-foreground hover:border-border-strong hover:bg-accent aria-expanded:bg-accent",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground",
        soft:
          "bg-primary/12 text-[color-mix(in_oklab,var(--primary),var(--foreground)_25%)] hover:bg-primary/20",
        destructive:
          "bg-danger text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)] hover:bg-[color-mix(in_oklab,var(--danger),black_8%)] focus-visible:ring-danger/50 dark:text-[#0B0D12]",
        "destructive-soft":
          "bg-danger/10 text-danger-foreground hover:bg-danger/18 focus-visible:ring-danger/40",
        link: "h-auto! px-0! text-primary underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-6 gap-1 rounded-sm px-2 text-caption [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-md px-2.5 text-body-sm [&_svg:not([class*='size-'])]:size-3.5",
        default: "h-8 px-3 text-body-sm",
        lg: "h-10 px-4 text-body",
        icon: "size-8",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2Icon className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants, type ButtonProps }
