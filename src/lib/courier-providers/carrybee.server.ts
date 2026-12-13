import { z } from "zod";
import type { LiveRateQuote } from "@/lib/courier";
import { carrierDistrictName, normalizedLocationKey, normalizedProviderLocalityKey } from "@/lib/locations";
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

const zonesSchema = z.object({
  error: z.boolean(),
  data: z.object({
    zones: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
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
type CarryBeeZone = { id: number; name: string } | null;
const zoneCache = new Map<string, { expiresAt: number; zones: Map<string, CarryBeeZone> }>();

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

async function getZoneIds(cityId: number) {
  const cached = zoneCache.get(String(cityId));
  if (cached && cached.expiresAt > Date.now()) return cached.zones;

  const url = new URL(`${apiBase}/cities/available-zones`);
  url.searchParams.set("city_id", String(cityId));
  const response = await fetchPublic(url.toString());
  const sourceZones = parseCarryBeeZones(await response.json());

  const zones = new Map<string, CarryBeeZone>();
  for (const zone of sourceZones) {
    const key = normalizedLocationKey(zone.name);
    zones.set(key, zones.has(key) ? null : zone);
  }
  zoneCache.set(String(cityId), { expiresAt: Date.now() + 24 * 60 * 60 * 1000, zones });
  return zones;
}

export async function getCarryBeeZoneChoices(cityName: string) {
  const cities = await getCityIds();
  const cityId = cities.get(normalizedLocationKey(carrierDistrictName(cityName)));
  if (!cityId) return [];
  const zones = await getZoneIds(cityId);
  return [...zones.values()]
    .filter((zone): zone is { id: number; name: string } => zone !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function parseCarryBeePrice(payload: unknown) {
  return priceSchema.parse(payload);
}

export function parseCarryBeeZones(payload: unknown) {
  const result = zonesSchema.parse(payload);
  if (result.error) throw new Error("CarryBee zone source returned an error");
  return result.data.zones;
}

export async function getCarryBeeQuote(
  input: LiveQuoteInput,
): Promise<LiveRateQuote> {
  const cities = await getCityIds();
  const from = cities.get(normalizedLocationKey(carrierDistrictName(input.pickup.district)));
  const to = cities.get(normalizedLocationKey(carrierDistrictName(input.destination.district)));
  if (!from || !to) {
    throw new Error("Location is not available in the CarryBee calculator");
  }
  const fromZone = await getZoneIds(from).then((zones) =>
    zones.get(normalizedProviderLocalityKey(input.pickup.locality, input.pickup.district)),
  );
  const toZone = await getZoneIds(to).then((zones) =>
    zones.get(normalizedProviderLocalityKey(input.destination.locality, input.destination.district)),
  );
  if (!fromZone || !toZone) {
    throw new Error("Select exact pickup and delivery zones listed by CarryBee");
  }

  const url = new URL(`${apiBase}/orders/landing-price-calculation`);
  url.search = new URLSearchParams({
    delivery_type: "1",
    item_type: "1",
    weight: String(Math.round(input.weight * 1000)),
    from_city_id: String(from),
    city_id: String(to),
    from_zone_id: String(fromZone.id),
    zone_id: String(toZone.id),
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
        `Delivery charge is live for CarryBee zones ${fromZone.name} → ${toZone.name}. Its public calculator has no COD input, so the COD-inclusive total is unavailable; check your merchant panel.`,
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
    notes: `Official live calculator using CarryBee zones: ${fromZone.name} → ${toZone.name}. Prepaid delivery fee.`,
    checkedAt: new Date().toISOString(),
    rankEligible: true,
  };
}
