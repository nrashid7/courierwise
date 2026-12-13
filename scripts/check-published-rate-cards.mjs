import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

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
  const html = await fetchText("https://ecourier.com.bd/resources/");
  const links = [...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)]
    .map((match) => match[1])
    .sort();
  if (links.length === 0) throw new Error("eCourier resource documents changed shape");
  return sha256(links.join("\n"));
}

const expected = JSON.parse(await readFile(hashFile, "utf8"));
const actual = {
  pathaoPublishedRateCard: await pathaoFingerprint(),
  eCourierPublicDocuments: await eCourierFingerprint(),
};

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
