/** Choices shared by onboarding and Settings → Workspace. Values match modules/organization/schemas.ts. */

export const INDUSTRIES = [
  "Software & SaaS",
  "Fintech & banking",
  "E-commerce & retail",
  "Healthcare",
  "Gaming & media",
  "Education",
  "Telecom",
  "Government & public sector",
  "Agency & consulting",
  "Other",
]

export const TEAM_SIZES = [
  { value: "1-10", label: "1–10", hint: "Small team" },
  { value: "11-50", label: "11–50", hint: "Growing" },
  { value: "51-200", label: "51–200", hint: "Mid-size" },
  { value: "201-1000", label: "201–1,000", hint: "Large" },
  { value: "1000+", label: "1,000+", hint: "Enterprise" },
] as const

export const METHODOLOGIES = [
  { value: "MANUAL", label: "Manual testing" },
  { value: "AUTOMATED", label: "Test automation" },
  { value: "EXPLORATORY", label: "Exploratory" },
  { value: "BDD", label: "BDD / Gherkin" },
  { value: "REGRESSION", label: "Regression suites" },
  { value: "PERFORMANCE", label: "Performance" },
  { value: "SECURITY", label: "Security" },
  { value: "ACCESSIBILITY", label: "Accessibility" },
] as const

export const PLATFORMS = [
  { value: "WEB", label: "Web" },
  { value: "IOS", label: "iOS" },
  { value: "ANDROID", label: "Android" },
  { value: "API", label: "API" },
  { value: "DESKTOP", label: "Desktop" },
] as const

export const FRAMEWORKS = ["Playwright", "Cypress", "Selenium", "Appium", "Jest", "Vitest", "pytest", "JUnit", "Postman", "k6", "Cucumber", "XCUITest", "Espresso"]

export const PRIORITIES = [
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
] as const

export const CADENCES = [
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "BIWEEKLY", label: "Every two weeks" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
] as const

export const TIMEZONES = [
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
]

export const PROJECT_COLORS = ["#8B7CFF", "#38BDF8", "#32C98A", "#F5B94C", "#F06475", "#2DD4BF", "#FB923C", "#F472B6"]

/** "Payments Platform" → "PAY". 2–10 letters/digits, starting with a letter. */
export function suggestProjectKey(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean)
  if (!words.length) return ""
  const key = words.length === 1 ? words[0]!.slice(0, 4) : words.map((w) => w[0]).join("").slice(0, 5)
  const clean = key.replace(/^[^A-Z]+/, "")
  return clean.length >= 2 ? clean : (clean + "PRJ").slice(0, 3)
}
