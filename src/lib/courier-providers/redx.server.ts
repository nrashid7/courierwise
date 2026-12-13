import { z } from "zod";
import type { LiveRateQuote } from "@/lib/courier";
import { carrierDistrictName, normalizedLocationKey, normalizedProviderLocalityKey } from "@/lib/locations";
import { fetchPublic } from "@/lib/courier-providers/shared.server";
import type { LiveQuoteInput } from "@/lib/courier-providers/types";

const sourceUrl = "https://redx.com.bd/";
const areaTreeUrl = "https://api.redx.com.bd/v2/area-tree?sort=true";
const calculatorUrl = "https://api.redx.com.bd/v4/logistics/charge-calculator";

const areaSchema = z.object({
  nodeType: z.string(),
  ID: z.number().int().positive(),
  NAME: z.string(),
  IS_COD_AVAILABLE: z.boolean().optional(),
  IS_HOME_DELIVERY: z.boolean().optional(),
  IS_PICKUP_AVAILABLE: z.boolean().optional(),
});

const districtSchema = z.object({
  nodeType: z.literal("district"),
  ID: z.number().int().positive(),
  NAME: z.string(),
  Areas: z.array(areaSchema),
});

const areaTreeSchema = z.object({
  isError: z.boolean(),
  body: z.object({
    Divisions: z.array(
      z.object({
        Districts: z.array(districtSchema),
      }),
    ),
  }),
});

const quoteSchema = z.object({
  isError: z.boolean(),
  body: z.object({
    shopupCharge: z.number().nonnegative(),
    cod: z.number().nonnegative(),
    returnCharge: z.number().nonnegative(),
    cash: z.number().nonnegative(),
  }),
});

interface RedxDistrict {
  name: string;
  areas: RedxArea[];
}

export interface RedxArea {
  id: number;
  name: string;
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
  codAvailable: boolean;
}

let districtCache:
  | {
      expiresAt: number;
      districts: Map<string, RedxDistrict>;
    }
  | undefined;

export function parseRedxDistricts(payload: unknown) {
  const tree = areaTreeSchema.parse(payload);
  if (tree.isError) throw new Error("REDX location source returned an error");

  const districts = new Map<string, RedxDistrict>();
  for (const division of tree.body.Divisions) {
    for (const district of division.Districts) {
      const record: RedxDistrict = {
        name: district.NAME,
        areas: district.Areas.map((area) => ({
          id: area.ID,
          name: area.NAME,
          pickupAvailable: area.IS_PICKUP_AVAILABLE !== false,
          deliveryAvailable: area.IS_HOME_DELIVERY !== false,
          codAvailable: area.IS_COD_AVAILABLE !== false,
        })),
      };
      districts.set(normalizedLocationKey(district.NAME), record);
      districts.set(normalizedLocationKey(carrierDistrictName(district.NAME)), record);
    }
  }
  return districts;
}

export async function getRedxAreaChoices(districtName: string) {
  const districts = await getDistricts();
  const district = districts.get(
    normalizedLocationKey(carrierDistrictName(districtName)),
  );
  if (!district) return [];
  const grouped = new Map<string, RedxArea[]>();
  for (const area of district.areas) {
    const key = normalizedLocationKey(area.name);
    grouped.set(key, [...(grouped.get(key) ?? []), area]);
  }
  return [...grouped.values()]
    .filter((areas) => areas.length === 1)
    .map(([{ id: _id, ...area }]) => area)
    .filter((area) => area.deliveryAvailable || area.pickupAvailable)
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function getDistricts() {
  if (districtCache && districtCache.expiresAt > Date.now()) {
    return districtCache.districts;
  }

  const response = await fetchPublic(areaTreeUrl, {
    headers: {
      Origin: "https://redx.com.bd",
      Referer: "https://redx.com.bd/",
    },
  });
  const districts = parseRedxDistricts(await response.json());
  districtCache = {
    districts,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
  return districts;
}

export function parseRedxQuote(payload: unknown) {
  return quoteSchema.parse(payload);
}

export async function getRedxQuote(input: LiveQuoteInput): Promise<LiveRateQuote> {
  const districts = await getDistricts();
  const from = districts.get(normalizedLocationKey(carrierDistrictName(input.pickup.district)));
  const to = districts.get(normalizedLocationKey(carrierDistrictName(input.destination.district)));
  if (!from || !to) {
    throw new Error("Location is not available in the REDX calculator");
  }

  const pickupMatches = from.areas.filter(
    (area) =>
      area.pickupAvailable &&
      normalizedProviderLocalityKey(area.name, input.pickup.district) ===
      normalizedProviderLocalityKey(input.pickup.locality, input.pickup.district),
  );
  const deliveryMatches = to.areas.filter(
    (area) =>
      area.deliveryAvailable &&
      normalizedProviderLocalityKey(area.name, input.destination.district) ===
      normalizedProviderLocalityKey(input.destination.locality, input.destination.district),
  );
  if (pickupMatches.length !== 1 || deliveryMatches.length !== 1) {
    throw new Error("Select an exact pickup and delivery area listed by REDX");
  }
  const [pickupArea] = pickupMatches;
  const [deliveryArea] = deliveryMatches;
  if (input.codAmount > 0 && !deliveryArea.codAvailable) {
    throw new Error("REDX does not support COD collection in the selected delivery area");
  }

  const url = new URL(calculatorUrl);
  url.search = new URLSearchParams({
    weight: String(Math.round(input.weight * 1000)),
    price: String(Math.round(input.codAmount)),
    pickupAreaId: String(pickupArea.id),
    deliveryAreaId: String(deliveryArea.id),
  }).toString();

  const response = await fetchPublic(url.toString(), {
    headers: {
      Origin: "https://redx.com.bd",
      Referer: "https://redx.com.bd/",
    },
  });
  const payload = parseRedxQuote(await response.json());
  if (payload.isError) throw new Error("REDX price source returned an error");

  const { shopupCharge, cod } = payload.body;
  return {
    courier_name: "REDX",
    deliveryCharge: shopupCharge,
    codFee: cod,
    total: shopupCharge + cod,
    sourceUrl,
    notes: `Official live calculator using exact REDX areas: ${pickupArea.name} → ${deliveryArea.name}. Delivery and COD charges are VAT inclusive.`,
    checkedAt: new Date().toISOString(),
    rankEligible: true,
  };
}
