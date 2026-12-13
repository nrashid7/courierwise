import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const hashFile = new URL("./rate-source-hashes.json", import.meta.url);

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8211;|&#8212;/g, "-")
    .replace(/&#038;|&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "CourierWise-Rate-Monitor/1.0",
      Accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.text();
}

async function pathaoFingerprint() {
  const html = await fetchText(
    "https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/",
  );
  const text = visibleText(html);
  const start = text.indexOf("Latest update:");
  const end = text.indexOf("Was this article helpful?", start);
  if (start < 0 || end <= start) throw new Error("Pathao price table changed shape");
  return sha256(text.slice(start, end));
}

async function eCourierFingerprint() {
  const html = await fetchText("https://ecourier.com.bd/pricing-information/");
  const text = visibleText(html);
  const start = text.indexOf("Inside Dhaka (Next Day Standard)");
  const end = text.indexOf("COD (Inside)", start);
  if (start < 0 || end <= start) throw new Error("eCourier pricing table changed shape");
  return sha256(text.slice(start, text.indexOf("Bulk order will start", end) + 80));
}

async function fingerprint(url, startMarker, endMarker, source) {
  const text = visibleText(await fetchText(url));
  const start = text.indexOf(startMarker);
  const end = text.indexOf(endMarker, start);
  if (start < 0 || end <= start) throw new Error(`${source} rate card changed shape`);
  return sha256(text.slice(start, end));
}

const expected = JSON.parse(await readFile(hashFile, "utf8"));
const actual = {
  pathaoPublishedRateCard: await pathaoFingerprint(),
  pathaoCourierPage: await fingerprint(
    "https://pathao.com/courier/?lang=en",
    "Courier Charge Plans",
    "Powering growth for amazing businesses",
    "Pathao courier pricing",
  ),
  eCourierPublishedRateCard: await eCourierFingerprint(),
  paperflyPublishedPricing: await sha256(
    visibleText(await fetchText("https://paperfly.com.bd/pricing")),
  ),
  paperflyTermsRateSchedule: await fingerprint(
    "https://www.paperfly.com.bd/terms",
    "Schedule of Charges",
    "Merchant Account Deactivation Process",
    "Paperfly terms",
  ),
};

if (process.argv.includes("--write-hashes")) {
  await writeFile(hashFile, `${JSON.stringify(actual, null, 2)}\n`);
  console.log("Stored reviewed official-source fingerprints.");
  process.exit(0);
}

let changed = false;
for (const [source, hash] of Object.entries(actual)) {
  if (expected[source] !== hash) {
    changed = true;
    console.error(`${source}: expected ${expected[source]}, received ${hash}`);
  } else {
    console.log(`${source}: unchanged`);
  }
}

if (changed) {
  console.error("An official published source changed. Review it before updating rate data.");
  process.exitCode = 1;
}
