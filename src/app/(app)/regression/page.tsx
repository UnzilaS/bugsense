import type { Metadata } from "next"
import { RegressionView } from "./view"

export const metadata: Metadata = { title: "Regression testing" }

export default function Page() {
  return <RegressionView />
}
