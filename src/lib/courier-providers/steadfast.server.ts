import { z } from "zod";
import type { LiveRateQuote } from "@/lib/courier";
import { carrierDistrictName, normalizedLocationKey } from "@/lib/locations";
import { fetchPublic } from "@/lib/courier-providers/shared.server";
import type { LiveQuoteInput } from "@/lib/courier-providers/types";

const pricingUrl = "https://steadfast.com.bd/pricing";
const quoteUrl = "https://steadfast.com.bd/pricing/quote";

const quoteSchema = z.object({
  charge: z.number().nonnegative(),
  available: z.boolean(),
  cod: z
    .object({
      amount: z.number().nonnegative(),
      rate: z.number().nonnegative(),
      charge: z.number().nonnegative(),
      receive: z.number(),
    })
    .nullable(),
});

let districtCache:
  | {
      expiresAt: number;
      districts: Map<string, string>;
    }
  | undefined;

function decodeHtml(value: string) {
  return value
    .replaceAll("&#039;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"');
}

export function parseSteadfastDistrictIds(html: string) {
  const districts = new Map<string, string>();
  const optionPattern =
    /<option\s+value="([^"]+)"[^>]*data-id="(\d+)"/gi;

  for (const match of html.matchAll(optionPattern)) {
    const district = decodeHtml(match[1]);
    const id = match[2];
    districts.set(normalizedLocationKey(district), id);
    districts.set(normalizedLocationKey(carrierDistrictName(district)), id);
  }

  return districts;
}

async function getDistrictIds() {
  if (districtCache && districtCache.expiresAt > Date.now()) {
    return districtCache.districts;
  }

  const response = await fetchPublic(pricingUrl);
  const districts = parseSteadfastDistrictIds(await response.text());
  if (districts.size === 0) {
    throw new Error("Could not parse Steadfast district identifiers");
  }
  districtCache = { districts, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
  return districts;
}

export function parseSteadfastQuote(payload: unknown) {
  return quoteSchema.parse(payload);
}

export async function getSteadfastQuote(
  input: LiveQuoteInput,
): Promise<LiveRateQuote> {
  const districts = await getDistrictIds();
  const from = districts.get(normalizedLocationKey(carrierDistrictName(input.pickup.district)));
  const to = districts.get(normalizedLocationKey(carrierDistrictName(input.destination.district)));

  if (!from || !to) {
    throw new Error("Location is not available in the Steadfast calculator");
  }

  const url = new URL(quoteUrl);
  url.search = new URLSearchParams({
    from,
    to,
    category: "1",
    weight: String(input.weight),
    service: "1",
    delivery: "0",
    cod: String(input.codAmount),
  }).toString();

  const response = await fetchPublic(url.toString());
  const quote = parseSteadfastQuote(await response.json());
  if (!quote.available) {
    throw new Error("Steadfast does not quote this route");
  }

  const codFee = quote.cod?.charge ?? 0;
  return {
    courier_name: "Steadfast",
    deliveryCharge: quote.charge,
    codFee,
    total: quote.charge + codFee,
    sourceUrl: pricingUrl,
    notes:
      quote.cod?.rate != null
        ? `Official live district-level calculator quote. The calculator prices by pickup/delivery district (not neighborhood); COD charge ${quote.cod.rate}%. Parcel dimensions and special handling can change the bill.`
        : "Official live district-level calculator quote. The calculator prices by pickup/delivery district (not neighborhood). Prepaid delivery only; parcel dimensions and special handling can change the bill.",
    checkedAt: new Date().toISOString(),
    rankEligible: true,
  };
}
