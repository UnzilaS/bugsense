import { clerkSetup } from "@clerk/testing/playwright";
import { test as setup } from "@playwright/test";

setup.describe.configure({ mode: "serial" });

// Fetches a Clerk Testing Token so the dev instance's bot protection lets Playwright through.
setup("clerk testing token", async () => {
  await clerkSetup();
});
