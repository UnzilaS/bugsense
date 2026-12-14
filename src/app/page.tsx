import { redirect } from "next/navigation"

// The marketing site lands here in a later phase (docs/PAGE_INVENTORY.md).
export default function Home() {
  redirect("/dashboard")
}
