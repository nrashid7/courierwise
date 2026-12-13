import { z } from "zod";
import type { LiveRateQuote } from "@/lib/courier";
import { carrierDistrictName, normalizedLocationKey } from "@/lib/locations";
import { fetchPublic } from "@/lib/courier-providers/shared.server";
import type { LiveQuoteInput } from "@/lib/courier-providers/types";

const sourceUrl = "https://carrybee.com/calculator";
const apiBase = "https://api-merchant.carrybee.com/api/v2";

const citiesSchema = z.object({
  error: z.boolean(),
  data: z.object({
    cities: z.array(
      z.object({
        id: z.number().int().positive(),
        name: z.string(),
      }),
    ),
  }),
});

const priceSchema = z.object({
  error: z.boolean(),
  data: z.object({
    delivery_fee: z.number().nonnegative(),
    discount: z.number().nonnegative(),
    total_fee: z.number().nonnegative(),
  }),
});

let cityCache:
  | {
      expiresAt: number;
      cities: Map<string, number>;
    }
  | undefined;

async function getCityIds() {
  if (cityCache && cityCache.expiresAt > Date.now()) return cityCache.cities;

  const response = await fetchPublic(`${apiBase}/country/1/cities`);
  const payload = citiesSchema.parse(await response.json());
  if (payload.error) throw new Error("CarryBee city source returned an error");

  const cities = new Map<string, number>();
  for (const city of payload.data.cities) {
    cities.set(normalizedLocationKey(city.name), city.id);
    cities.set(normalizedLocationKey(carrierDistrictName(city.name)), city.id);
  }
  cityCache = { cities, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
  return cities;
}

export function parseCarryBeePrice(payload: unknown) {
  return priceSchema.parse(payload);
}

export async function getCarryBeeQuote(
  input: LiveQuoteInput,
): Promise<LiveRateQuote> {
  const cities = await getCityIds();
  const from = cities.get(normalizedLocationKey(carrierDistrictName(input.pickup)));
  const to = cities.get(normalizedLocationKey(carrierDistrictName(input.destination)));
  if (!from || !to) {
    throw new Error("Location is not available in the CarryBee calculator");
  }

  const url = new URL(`${apiBase}/orders/landing-price-calculation`);
  url.search = new URLSearchParams({
    delivery_type: "1",
    item_type: "1",
    weight: String(Math.round(input.weight * 1000)),
    from_city_id: String(from),
    city_id: String(to),
  }).toString();

  const response = await fetchPublic(url.toString());
  const payload = parseCarryBeePrice(await response.json());
  if (payload.error) throw new Error("CarryBee price source returned an error");

  const deliveryCharge = payload.data.delivery_fee;
  if (input.codAmount > 0) {
    return {
      courier_name: "CarryBee",
      deliveryCharge,
      codFee: null,
      total: null,
      sourceUrl,
      notes:
        "Delivery charge is live. CarryBee does not publish its COD fee in the public calculator; use the merchant panel for the full COD cost.",
      checkedAt: new Date().toISOString(),
      rankEligible: false,
    };
  }

  return {
    courier_name: "CarryBee",
    deliveryCharge,
    codFee: 0,
    total: deliveryCharge,
    sourceUrl,
    notes: "Official live calculator. Prepaid delivery fee.",
    checkedAt: new Date().toISOString(),
    rankEligible: true,
  };
}
