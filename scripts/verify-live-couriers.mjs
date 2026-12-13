import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const bundledBrowser = chromium.executablePath();
const localBrowser = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find(existsSync);
const executablePath =
  process.env.CHROME_EXECUTABLE_PATH ??
  (existsSync(bundledBrowser) ? bundledBrowser : localBrowser);

if (!executablePath) {
  throw new Error("No Chromium browser is available. Run `npx playwright install chromium`.");
}

const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({
  locale: "en-US",
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
});
page.setDefaultTimeout(8_000);

const evidence = [];
const carryBeeZoneIds = new Map();
page.on("response", async (response) => {
  if (!response.url().includes("/cities/available-zones?")) return;
  try {
    const body = await response.json();
    for (const zone of body.data?.zones ?? []) {
      carryBeeZoneIds.set(zone.name.toLowerCase(), zone.id);
    }
  } catch {
    // The calculator's actual quote assertion below will fail if its zones
    // were not readable from the official public location source.
  }
});

async function captureQuote(urlPart, action, inspect) {
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes(urlPart) && response.status() === 200,
  );
  await action();
  const response = await responsePromise;
  const body = await response.json();
  const visible = await page.locator("body").innerText();
  inspect(body, visible, response.url());
  evidence.push({ url: response.url(), body });
}

try {
  await page.goto("https://steadfast.com.bd/pricing", { waitUntil: "networkidle" });
  await page.locator("#rate-weight").fill("1");
  await page.locator("#rate-cod").fill("1500");
  await page.locator('input[name="to"]').evaluate((element) => {
    element.value = "2";
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await captureQuote(
    "/pricing/quote?from=1&to=2&category=1&weight=1&service=1&delivery=0&cod=1500",
    () => page.getByPlaceholder("Search a district…").nth(1).fill("Chattogram"),
    (body, visible) => {
      if (body.charge !== 135 || !visible.includes("৳135")) {
        throw new Error("Steadfast calculator did not match its public quote response");
      }
    },
  );

  await page.goto("https://redx.com.bd/", { waitUntil: "networkidle" });
  await page.getByText("Select pickup area", { exact: true }).click();
  await page.getByText(/^Dhaka\s*13$/).click();
  await page.getByText(/^Dhaka\s*\d+$/).last().click();
  await page.getByText("Adabor(Mohammadpur)", { exact: true }).click();
  await page.getByText("Select delivery area", { exact: true }).click();
  await page.getByText(/^Dhaka\s*13$/).click();
  await page.getByText(/^Dhaka\s*\d+$/).last().click();
  await page.getByText("Agargaon(Dhaka)", { exact: true }).click();
  await page.locator('input[name="weight"]').fill("1");
  await page.locator('input[name="price"]').fill("1500");
  await captureQuote(
    "/v4/logistics/charge-calculator?weight=1000&price=1500",
    () => page.getByRole("button", { name: "Calculate price" }).click(),
    (body, visible) => {
      if (body.body?.shopupCharge !== 65 || !visible.includes("Tk. 65")) {
        throw new Error("REDX calculator did not match its public quote response");
      }
    },
  );

  await page.goto("https://carrybee.com/calculator", { waitUntil: "networkidle" });
  const pickup = page.getByLabel("Pickup", { exact: true });
  await pickup.click();
  await pickup.fill("Dhaka");
  await page.getByRole("button", { name: "Dhaka", exact: true }).last().click();
  const pickupZone = page.getByLabel("Pickup Zone", { exact: true });
  await pickupZone.click();
  await page.getByText("Adabor", { exact: true }).last().click();

  const delivery = page.getByLabel("Delivery", { exact: true });
  await delivery.click();
  await delivery.fill("Dhaka");
  await page.getByRole("button", { name: "Dhaka", exact: true }).last().click();
  const deliveryZone = page.getByLabel("Delivery Zone", { exact: true });
  await deliveryZone.click();
  await page.getByText("Adabor", { exact: true }).last().click();

  await captureQuote(
    "/orders/landing-price-calculation?delivery_type=1&item_type=1&weight=1000",
    () => page.getByPlaceholder("e.g. 0.5").fill("1"),
    (body, visible) => {
      const fee = body.data?.delivery_fee;
      if (typeof fee !== "number" || !visible.includes(`৳${fee}`)) {
        throw new Error("CarryBee calculator did not match its public quote response");
      }
    },
  );
  const carryBeeQuote = evidence.at(-1);
  const carryBeeUrl = new URL(carryBeeQuote.url);
  const adaborZoneId = carryBeeZoneIds.get("adabor");
  if (
    !adaborZoneId ||
    carryBeeUrl.searchParams.get("from_zone_id") !== String(adaborZoneId) ||
    carryBeeUrl.searchParams.get("zone_id") !== String(adaborZoneId)
  ) {
    throw new Error("CarryBee calculator quote did not use the selected official zone IDs");
  }

  console.log(JSON.stringify({ ok: true, checkedAt: new Date().toISOString(), evidence }, null, 2));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await Promise.race([
    browser.close().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3_000)),
  ]);
  process.exit(process.exitCode ?? 0);
}
