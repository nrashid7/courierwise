import { findLocation, locationGroup, normalizedProviderLocalityKey } from "@/lib/locations";

export type Zone =
  | "Inside Dhaka"
  | "Dhaka Suburbs"
  | "Outside Dhaka"
  | "Outside Dhaka → Outside Dhaka"
  | "Inbound to Dhaka"
  | "Within the same district"
  | "Between Dhaka suburban cities"
  | "Dhaka suburbs to outside Dhaka"
  | "Outside Dhaka to Dhaka suburbs";

export const ZONES: Zone[] = [
  "Inside Dhaka",
  "Dhaka Suburbs",
  "Outside Dhaka",
  "Outside Dhaka → Outside Dhaka",
  "Inbound to Dhaka",
  "Within the same district",
  "Between Dhaka suburban cities",
  "Dhaka suburbs to outside Dhaka",
  "Outside Dhaka to Dhaka suburbs",
];

export const COURIERS = [
  "Pathao",
  "REDX",
  "Steadfast",
  "CarryBee",
  "eCourier",
  "Paperfly",
  "Delivery Tiger",
] as const;
export type CourierName = (typeof COURIERS)[number];

export { CITIES } from "@/lib/locations";

export type VerificationStatus =
  | "VERIFIED"
  | "COMMUNITY_VERIFIED"
  | "ESTIMATED"
  | "OUTDATED"
  | "DISPUTED";

/** Numeric confidence 0..1. */
export type ConfidenceScore = number;

export type CanonicalZone =
  | "INSIDE_DHAKA"
  | "SUBURBAN"
  | "OUTSIDE_DHAKA"
  | "INTER_DISTRICT"
  | "INBOUND_DHAKA"
  | "LOCAL_DISTRICT"
  | "SUBURBAN_CROSS_CITY"
  | "SUBURBAN_TO_OUTSIDE"
  | "OUTSIDE_TO_SUBURBAN";

export const CANONICAL_ZONE_LABELS: Record<CanonicalZone, string> = {
  INSIDE_DHAKA: "Inside Dhaka",
  SUBURBAN: "Dhaka Suburbs",
  OUTSIDE_DHAKA: "Dhaka to Outside Dhaka",
  INTER_DISTRICT: "Outside Dhaka to Outside Dhaka",
  INBOUND_DHAKA: "Inbound to Dhaka",
  LOCAL_DISTRICT: "Within the same district",
  SUBURBAN_CROSS_CITY: "Between Dhaka suburban cities",
  SUBURBAN_TO_OUTSIDE: "Dhaka suburbs to outside Dhaka",
  OUTSIDE_TO_SUBURBAN: "Outside Dhaka to Dhaka suburbs",
};

export const VERIFICATION_STATUSES: VerificationStatus[] = [
  "VERIFIED",
  "COMMUNITY_VERIFIED",
  "ESTIMATED",
  "OUTDATED",
  "DISPUTED",
];

export interface CourierRateSlab {
  id: string;
  courier_name: string;
  zone: string;
  min_weight: number;
  max_weight: number;
  price: number;
  cod_percent: number;
  cod_fixed_fee: number;
  extra_kg_price: number;
  min_charge: number;
  estimated_delivery_time: string | null;
  notes: string | null;
  source_url: string | null;
  source_type: string | null;
  verification_status: VerificationStatus;
  confidence_score: ConfidenceScore;
  estimated_flag: boolean;
  verified_by: string | null;
  last_verified_date: string | null;
  last_verified_at: string | null;
  active: boolean;
  canonical_zone: CanonicalZone | string;
}

export interface QuoteInput {
  canonicalZone: CanonicalZone;
  weight: number;
  codAmount: number;
}

export interface SlabQuoteResult {
  courier_name: string;
  slab: CourierRateSlab;
  deliveryCharge: number;
  codFee: number;
  total: number;
  weightRangeLabel: string;
  /** True when computed by extrapolating beyond the largest published slab. */
  overflow: boolean;
  sourceKind: "live" | "slab";
  rankEligible: boolean;
}

export interface LiveRateQuote {
  courier_name: string;
  deliveryCharge: number;
  codFee: number | null;
  total: number | null;
  sourceUrl: string;
  notes: string;
  checkedAt: string;
  rankEligible: boolean;
}

/** Map a legacy display zone string to its canonical zone, if recognised. */
export function legacyZoneToCanonical(zone: string | undefined | null): CanonicalZone {
  switch ((zone ?? "").trim()) {
    case "Inside Dhaka":
      return "INSIDE_DHAKA";
    case "Dhaka Suburbs":
    case "Sub-Dhaka":
      return "SUBURBAN";
    case "Outside Dhaka":
    case "Dhaka to Outside Dhaka":
      return "OUTSIDE_DHAKA";
    case "Outside Dhaka → Outside Dhaka":
    case "Outside Dhaka to Outside Dhaka":
    case "Inter-District":
      return "INTER_DISTRICT";
    default:
      return "INSIDE_DHAKA";
  }
}

/**
 * Infer the canonical delivery zone from pickup + destination city names.
 * Case-insensitive, trims input, tolerates messy capitalization.
 */
export function inferZone(
  pickup: string,
  destination: string,
  pickupLocality?: string,
  destinationLocality?: string,
): CanonicalZone {
  const pickupLocalityGroup = pickupLocality
    ? locationGroup(normalizedProviderLocalityKey(pickupLocality, pickup))
    : null;
  const destinationLocalityGroup = destinationLocality
    ? locationGroup(normalizedProviderLocalityKey(destinationLocality, destination))
    : null;
  const p = pickupLocalityGroup === "suburban" ? "suburban" : locationGroup(pickup);
  const d = destinationLocalityGroup === "suburban" ? "suburban" : locationGroup(destination);

  const pickupLocation = findLocation(pickup);
  const destinationLocation = findLocation(destination);
  const sameParentDistrict =
    (pickupLocation && destinationLocation && pickupLocation.name === destinationLocation.name) ||
    pickup.trim().toLowerCase() === destination.trim().toLowerCase();
  const sameRouteLocality = Boolean(
    p === "suburban" && d === "suburban" &&
    pickupLocality && destinationLocality &&
    pickupLocality.trim().toLowerCase() === destinationLocality.trim().toLowerCase(),
  );
  const sameLocation = sameRouteLocality || sameParentDistrict;

  if (p === "dhaka_city" && d === "dhaka_city") return "INSIDE_DHAKA";
  if (p === "dhaka_city" && d === "suburban") return "SUBURBAN";
  if (p === "dhaka_city") return "OUTSIDE_DHAKA";
  if (d === "dhaka_city") return "INBOUND_DHAKA";
  if (p === "suburban" && d === "district") return "SUBURBAN_TO_OUTSIDE";
  if (p === "district" && d === "suburban") return "OUTSIDE_TO_SUBURBAN";
  if (p === "suburban" && d === "suburban") {
    return sameLocation ? "LOCAL_DISTRICT" : "SUBURBAN_CROSS_CITY";
  }

  if (sameLocation) return "LOCAL_DISTRICT";

  return "INTER_DISTRICT";
}

/**
 * Slab-based pricing engine with dynamic extra-kg pricing and minimum-charge support.
 * Filters by canonical_zone (zone-normalisation safe).
 */
export function rankSlabQuotes(
  slabs: CourierRateSlab[],
  input: QuoteInput,
): SlabQuoteResult[] {
  const byCourier = new Map<string, CourierRateSlab[]>();
  for (const s of slabs) {
    if (!s.active || s.canonical_zone !== input.canonicalZone) continue;
    if (!byCourier.has(s.courier_name)) byCourier.set(s.courier_name, []);
    byCourier.get(s.courier_name)!.push(s);
  }

  const results: SlabQuoteResult[] = [];
  for (const [courier, list] of byCourier) {
    const sorted = [...list].sort((a, b) => {
      const minDifference = Number(a.min_weight) - Number(b.min_weight);
      if (minDifference !== 0) return minDifference;
      return Number(a.max_weight) - Number(b.max_weight);
    });

    let slab = sorted.find((s) => {
      const min = Number(s.min_weight);
      const max = Number(s.max_weight);
      if (min === 0) return input.weight >= 0 && input.weight <= max;
      return input.weight > min && input.weight <= max;
    });

    let overflow = false;
    let overflowCharge = 0;

    if (!slab) {
      const largest = sorted[sorted.length - 1];
      if (!largest) continue;
      const extra = Number(largest.extra_kg_price) || 0;
      if (extra <= 0) continue; // no way to extrapolate
      if (input.weight <= Number(largest.max_weight)) continue;
      const overWeight = input.weight - Number(largest.max_weight);
      overflowCharge = Math.ceil(overWeight) * extra;
      slab = largest;
      overflow = true;
    }

    const basePrice = Number(slab.price) || 0;
    const minCharge = Number(slab.min_charge) || 0;
    const deliveryCharge = Math.max(minCharge, basePrice + overflowCharge);

    let codFee = 0;
    if (input.codAmount > 0) {
      const percentFee = (input.codAmount * Number(slab.cod_percent || 0)) / 100;
      codFee = Math.max(Number(slab.cod_fixed_fee) || 0, percentFee);
    }
    const total = deliveryCharge + codFee;

    const weightRangeLabel = overflow
      ? `${slab.max_weight}+ kg (extrapolated)`
      : `${slab.min_weight}–${slab.max_weight} kg slab`;

    const sourceDate = slab.last_verified_at ?? slab.last_verified_date;
    const sourceTime = sourceDate ? new Date(sourceDate).getTime() : Number.NaN;
    const sourceAgeDays = Number.isNaN(sourceTime)
      ? Number.POSITIVE_INFINITY
      : (Date.now() - sourceTime) / 86_400_000;

    results.push({
      courier_name: courier,
      slab,
      deliveryCharge: Math.round(deliveryCharge * 100) / 100,
      codFee: Math.round(codFee * 100) / 100,
      total: Math.round(total * 100) / 100,
      weightRangeLabel,
      overflow,
      sourceKind: "slab",
      rankEligible:
        slab.source_type === "official" &&
        slab.verification_status === "VERIFIED" &&
        !slab.estimated_flag &&
        !slab.notes?.startsWith("Reference only:") &&
        sourceAgeDays >= 0 &&
        sourceAgeDays <= 90,
    });
  }

  return results.sort((a, b) => {
    if (a.rankEligible !== b.rankEligible) return a.rankEligible ? -1 : 1;
    return a.total - b.total;
  });
}

export function mergeLiveRateQuotes(
  slabs: CourierRateSlab[],
  liveQuotes: LiveRateQuote[],
  input: QuoteInput,
): SlabQuoteResult[] {
  const byCourier = new Map(
    rankSlabQuotes(slabs, input).map((quote) => [quote.courier_name, quote]),
  );

  for (const live of liveQuotes) {
    if (live.total == null || !Number.isFinite(live.total) || live.total < 0) continue;
    const checkedAt = live.checkedAt || new Date().toISOString();
    const slab: CourierRateSlab = {
      id: `live:${live.courier_name}:${checkedAt}`,
      courier_name: live.courier_name,
      zone: input.canonicalZone,
      min_weight: 0,
      max_weight: input.weight,
      price: live.deliveryCharge,
      cod_percent: 0,
      cod_fixed_fee: live.codFee ?? 0,
      extra_kg_price: 0,
      min_charge: 0,
      estimated_delivery_time: null,
      notes: live.notes,
      source_url: live.sourceUrl,
      source_type: "live",
      verification_status: "VERIFIED",
      confidence_score: 1,
      estimated_flag: false,
      verified_by: "Official live calculator",
      last_verified_date: checkedAt.slice(0, 10),
      last_verified_at: checkedAt,
      active: true,
      canonical_zone: input.canonicalZone,
    };

    byCourier.set(live.courier_name, {
      courier_name: live.courier_name,
      slab,
      deliveryCharge: live.deliveryCharge,
      codFee: live.codFee ?? 0,
      total: live.total,
      weightRangeLabel: `Live quote for ${input.weight} kg`,
      overflow: false,
      sourceKind: "live",
      rankEligible: live.rankEligible,
    });
  }

  return Array.from(byCourier.values()).sort((a, b) => {
    if (a.rankEligible !== b.rankEligible) return a.rankEligible ? -1 : 1;
    return a.total - b.total;
  });
}

export function confidenceLabel(slab: CourierRateSlab, overflow = false): {
  label: string;
  tone: "success" | "warning" | "muted";
} {
  if (slab.source_type === "live") {
    return { label: "Live rate", tone: "success" };
  }
  if (slab.verification_status === "DISPUTED") {
    return { label: "Disputed", tone: "warning" };
  }
  if (slab.verification_status === "OUTDATED") {
    return { label: "Needs recheck", tone: "warning" };
  }
  if (overflow) {
    return { label: "Estimated", tone: "muted" };
  }
  if (slab.verification_status === "VERIFIED") {
    const sourceDate = slab.last_verified_at ?? slab.last_verified_date;
    const sourceTime = sourceDate ? new Date(sourceDate).getTime() : Number.NaN;
    const sourceAgeDays = (Date.now() - sourceTime) / 86_400_000;
    if (
      slab.source_type !== "official" ||
      slab.estimated_flag ||
      Number.isNaN(sourceTime) ||
      sourceAgeDays < 0 ||
      sourceAgeDays > 90
    ) {
      return { label: "Needs recheck", tone: "warning" };
    }
    return { label: "Official rate card", tone: "success" };
  }
  if (slab.verification_status === "COMMUNITY_VERIFIED") {
    return { label: "Community sourced", tone: "warning" };
  }
  if (slab.verification_status === "ESTIMATED" || slab.estimated_flag) {
    return { label: "Estimated", tone: "muted" };
  }
  const score = Number(slab.confidence_score) || 0;
  return { label: score >= 0.5 ? "Likely accurate" : "Unverified", tone: "muted" };
}
