import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const browserPath =
  process.env.CHROME_EXECUTABLE_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
if (!existsSync(browserPath)) throw new Error(`Chrome not found at ${browserPath}`);

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const resultUrl =
  `${baseUrl}/results?pickup=Dhaka&destination=Chattogram` +
  "&canonicalZone=OUTSIDE_DHAKA&weight=1&cod=1500";

const browser = await chromium.launch({ headless: true, executablePath: browserPath });
const outputDir = new URL("../.smoke/", import.meta.url);
mkdirSync(outputDir, { recursive: true });
const outputPath = fileURLToPath(outputDir);

for (const viewport of [
  { name: "desktop", width: 1365, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  const page = await browser.newPage({ viewport });
  await page.goto(resultUrl, { waitUntil: "networkidle" });
  await page.getByText(/live rates checked now/i).waitFor();
  await page.getByText("REDX", { exact: true }).first().waitFor();
  await page.getByText("Steadfast", { exact: true }).first().waitFor();
  await page.getByText("eCourier", { exact: true }).first().waitFor();
  await page.getByText("Paperfly", { exact: true }).first().waitFor();
  await page.getByText("Reference only", { exact: true }).first().waitFor();
  await page.screenshot({
    path: `${outputPath}${viewport.name}-results.png`,
    fullPage: true,
  });
  console.log(`${viewport.name}: ${await page.title()}`);
  await page.close();
}

await Promise.race([
  browser.close().catch(() => undefined),
  new Promise((resolve) => setTimeout(resolve, 3_000)),
]);
process.exit(0);
