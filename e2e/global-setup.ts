import fs from "fs";
import { chromium, type FullConfig } from "@playwright/test";

const accounts = [
  { role: "admin", email: "admin@example.com" },
  { role: "instructor", email: "instructor@example.com" },
  { role: "student", email: "student@example.com" },
];

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL!;
  const password = process.env.SEED_PASSWORD ?? "ChangeMe123!";
  fs.mkdirSync("e2e/.auth", { recursive: true });

  const browser = await chromium.launch();
  for (const a of accounts) {
    const page = await browser.newPage({ baseURL });
    await page.goto("/login");
    await page.getByLabel("Email").fill(a.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.context().storageState({ path: `e2e/.auth/${a.role}.json` });
    await page.close();
  }
  await browser.close();
}
