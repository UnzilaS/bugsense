import { createCn } from "cn/config"

/**
 * Class merger aware of the BugSense type scale and elevation tokens.
 * Without this, `text-body-sm text-muted-foreground` would be treated as two
 * conflicting `text-*` classes and the font size would be dropped.
 */
export const cn = createCn({
  extend: {
    theme: {
      text: ["display", "heading-1", "heading-2", "heading-3", "heading-4", "body-lg", "body", "body-sm", "caption", "micro"],
      shadow: ["card", "popover", "overlay", "glow"],
    },
  },
})
