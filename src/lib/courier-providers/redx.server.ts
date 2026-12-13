import { z } from "zod";
import type { LiveRateQuote } from "@/lib/courier";
import { carrierDistrictName, normalizedLocationKey } from "@/lib/locations";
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
  pickupAreaId: number;
  deliveryAreaId: number;
  hasDistrictArea: boolean;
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
      // A district-level user selection must not silently map to the first
      // locality in REDX's list (which can be a remote upazila). Prefer an
      // area explicitly named for the district; otherwise retain a proxy ID
      // only so we can show a diagnostic quote without ranking it.
      const districtArea = district.Areas.find(
        (area) => normalizedLocationKey(area.NAME) === normalizedLocationKey(district.NAME),
      );
      const pickupArea =
        (districtArea?.IS_PICKUP_AVAILABLE !== false ? districtArea : undefined) ??
        district.Areas.find((area) => area.IS_PICKUP_AVAILABLE !== false);
      const deliveryArea =
        (districtArea?.IS_HOME_DELIVERY !== false ? districtArea : undefined) ??
        district.Areas.find((area) => area.IS_HOME_DELIVERY !== false);
      if (!pickupArea || !deliveryArea) continue;

      const record: RedxDistrict = {
        name: district.NAME,
        pickupAreaId: pickupArea.ID,
        deliveryAreaId: deliveryArea.ID,
        hasDistrictArea: Boolean(districtArea),
      };
      districts.set(normalizedLocationKey(district.NAME), record);
      districts.set(normalizedLocationKey(carrierDistrictName(district.NAME)), record);
    }
  }
  return districts;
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
  const from = districts.get(normalizedLocationKey(carrierDistrictName(input.pickup)));
  const to = districts.get(normalizedLocationKey(carrierDistrictName(input.destination)));
  if (!from || !to) {
    throw new Error("Location is not available in the REDX calculator");
  }

  const url = new URL(calculatorUrl);
  url.search = new URLSearchParams({
    weight: String(Math.round(input.weight * 1000)),
    price: String(Math.round(input.codAmount)),
    pickupAreaId: String(from.pickupAreaId),
    deliveryAreaId: String(to.deliveryAreaId),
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
  const exactDistrictMatch = from.hasDistrictArea && to.hasDistrictArea;
  return {
    courier_name: "REDX",
    deliveryCharge: shopupCharge,
    codFee: cod,
    total: shopupCharge + cod,
    sourceUrl,
    notes: exactDistrictMatch
      ? "Official live calculator using the district-named area. The form only captures district-level locations; confirm the exact locality's availability and fee. Delivery and COD charges are VAT inclusive."
      : "Official live calculator returned a proxy locality because the form only captures districts. This is not a reliable exact-location quote and is not ranked. Delivery and COD charges are VAT inclusive.",
    checkedAt: new Date().toISOString(),
    rankEligible: exactDistrictMatch,
  };
}
