/**
 * BugSense design tokens: TypeScript mirror of src/app/globals.css.
 *
 * globals.css is the source of truth for styling. This file exists so docs,
 * charts and the /design-system page can read the same values in code.
 * If you change a value here, change it in globals.css too.
 */

export const brand = {
  name: "BugSense",
  tagline: "Understand. Test. Detect. Improve.",
} as const

export const colors = {
  dark: {
    background: "#0B0D12",
    sidebar: "#10131B",
    card: "#151A24",
    elevated: "#1B2230",
    primary: "#8B7CFF",
    secondary: "#38BDF8",
    success: "#32C98A",
    warning: "#F5B94C",
    danger: "#F06475",
    textPrimary: "#F1F3F8",
    textSecondary: "#939BAD",
    border: "#252C39",
  },
  light: {
    background: "#F7F8FB",
    sidebar: "#F1F2F6",
    card: "#FFFFFF",
    elevated: "#F1F3F7",
    primary: "#6C5CF0",
    secondary: "#0284C7",
    success: "#138A5B",
    warning: "#A86A06",
    danger: "#D23F53",
    textPrimary: "#0F1219",
    textSecondary: "#5B6477",
    border: "#E3E6ED",
  },
} as const

/** Tailwind class → role. Used by the docs page. */
export const colorRoles = [
  { token: "background", cls: "bg-background", use: "App canvas" },
  { token: "sidebar", cls: "bg-sidebar", use: "Left navigation" },
  { token: "card", cls: "bg-card", use: "Cards, tables, panels" },
  { token: "elevated", cls: "bg-elevated", use: "Popovers, menus, raised rows" },
  { token: "primary", cls: "bg-primary", use: "Primary actions, focus, selection" },
  { token: "info", cls: "bg-info", use: "Secondary accent, links, info states" },
  { token: "success", cls: "bg-success", use: "Passed, resolved, healthy" },
  { token: "warning", cls: "bg-warning", use: "Flaky, at risk, pending review" },
  { token: "danger", cls: "bg-danger", use: "Failed, critical, destructive" },
  { token: "foreground", cls: "bg-foreground", use: "Primary text" },
  { token: "muted-foreground", cls: "bg-muted-foreground", use: "Secondary text" },
  { token: "border", cls: "bg-border", use: "Dividers, outlines" },
] as const

export const typeScale = [
  { name: "display", cls: "text-display font-heading", size: "36 / 42", weight: 600, use: "Marketing, empty hero" },
  { name: "heading-1", cls: "text-heading-1 font-heading", size: "28 / 34", weight: 600, use: "Page title" },
  { name: "heading-2", cls: "text-heading-2 font-heading", size: "22 / 28", weight: 600, use: "Section title" },
  { name: "heading-3", cls: "text-heading-3 font-heading", size: "18 / 24", weight: 600, use: "Card / dialog title" },
  { name: "heading-4", cls: "text-heading-4 font-heading", size: "15 / 22", weight: 600, use: "Group label, table title" },
  { name: "body-lg", cls: "text-body-lg", size: "15 / 24", weight: 400, use: "Lead paragraphs" },
  { name: "body", cls: "text-body", size: "14 / 22", weight: 400, use: "Default UI text" },
  { name: "body-sm", cls: "text-body-sm", size: "13 / 20", weight: 400, use: "Dense UI, tables, menus" },
  { name: "caption", cls: "text-caption", size: "12 / 16", weight: 400, use: "Meta, helper text" },
  { name: "micro", cls: "text-micro uppercase", size: "11 / 14", weight: 500, use: "Overlines, section labels" },
  { name: "mono", cls: "font-mono text-body-sm", size: "13 / 20", weight: 400, use: "IDs, code, stack traces" },
] as const

/** 4px base grid. Tailwind's spacing unit is 0.25rem = 4px. */
export const spacing = [
  { token: "0.5", px: 2, use: "Hairline gaps, icon nudges" },
  { token: "1", px: 4, use: "Icon ↔ label in badges" },
  { token: "1.5", px: 6, use: "Icon ↔ label in buttons" },
  { token: "2", px: 8, use: "Inline controls, menu padding" },
  { token: "3", px: 12, use: "Field stacks, list rows" },
  { token: "4", px: 16, use: "Card padding (compact), grid gap" },
  { token: "5", px: 20, use: "Card padding (default)" },
  { token: "6", px: 24, use: "Section gap, page gutter (mobile)" },
  { token: "8", px: 32, use: "Page gutter (desktop), block gap" },
  { token: "12", px: 48, use: "Page section separation" },
  { token: "16", px: 64, use: "Empty-state breathing room" },
] as const

export const radii = [
  { token: "xs", px: 4, use: "Kbd, tiny chips" },
  { token: "sm", px: 6, use: "Badges, small buttons" },
  { token: "md", px: 8, use: "Buttons, inputs, menu items" },
  { token: "lg", px: 10, use: "Dropdowns, popovers" },
  { token: "xl", px: 14, use: "Cards, dialogs, drawers" },
  { token: "2xl", px: 18, use: "Command palette, hero panels" },
  { token: "full", px: 9999, use: "Avatars, status dots, pills" },
] as const

export const layout = {
  sidebar: 240,
  sidebarCollapsed: 56,
  topbar: 52,
  contentMax: 1440,
  breakpoints: { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 },
} as const

/** Motion presets for Framer Motion (motion/react). Keep animation subtle. */
export const motion = {
  duration: { instant: 0.08, fast: 0.15, base: 0.2, slow: 0.32 },
  ease: {
    out: [0.16, 1, 0.3, 1] as [number, number, number, number],
    standard: [0.2, 0, 0, 1] as [number, number, number, number],
  },
  spring: { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const,
} as const
