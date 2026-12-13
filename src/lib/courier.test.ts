import { describe, expect, it } from "vitest";
import {
  confidenceLabel,
  inferZone,
  mergeLiveRateQuotes,
  rankSlabQuotes,
  type CourierRateSlab,
  type QuoteInput,
} from "@/lib/courier";

function slab(overrides: Partial<CourierRateSlab> = {}): CourierRateSlab {
  const checkedAt = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    courier_name: "Pathao",
    zone: "Inside Dhaka",
    min_weight: 0,
    max_weight: 1,
    price: 70,
    cod_percent: 1,
    cod_fixed_fee: 0,
    extra_kg_price: 0,
    min_charge: 0,
    estimated_delivery_time: "1 day",
    notes: null,
    source_url: "https://help.pathao.com/",
    source_type: "official",
    verification_status: "VERIFIED",
    confidence_score: 0.95,
    estimated_flag: false,
    verified_by: null,
    last_verified_date: checkedAt.slice(0, 10),
    last_verified_at: checkedAt,
    active: true,
    canonical_zone: "INSIDE_DHAKA",
    ...overrides,
  };
}

const insideDhaka: QuoteInput = {
  canonicalZone: "INSIDE_DHAKA",
  weight: 1,
  codAmount: 1_500,
};

describe("rankSlabQuotes", () => {
  it("uses inclusive upper boundaries at exact slab edges", () => {
    const quotes = rankSlabQuotes(
      [
        slab({ min_weight: 0, max_weight: 1, price: 70 }),
        slab({ min_weight: 1, max_weight: 2, price: 90 }),
      ],
      insideDhaka,
    );

    expect(quotes).toHaveLength(1);
    expect(quotes[0].deliveryCharge).toBe(70);
  });

  it("does not extrapolate across an unpublished slab gap", () => {
    const quotes = rankSlabQuotes(
      [
        slab({ min_weight: 0, max_weight: 1, price: 70 }),
        slab({
          min_weight: 2,
          max_weight: 3,
          price: 130,
          extra_kg_price: 20,
        }),
      ],
      { ...insideDhaka, weight: 1.5 },
    );

    expect(quotes).toEqual([]);
  });

  it("extrapolates only above the largest published slab", () => {
    const quotes = rankSlabQuotes(
      [
        slab({
          min_weight: 0,
          max_weight: 2,
          price: 90,
          extra_kg_price: 15,
        }),
      ],
      { ...insideDhaka, weight: 2.5, codAmount: 0 },
    );

    expect(quotes[0].overflow).toBe(true);
    expect(quotes[0].deliveryCharge).toBe(105);
  });

  it("keeps Delivery Tiger outside the definitive ranking", () => {
    const quotes = rankSlabQuotes(
      [
        slab({
          courier_name: "Delivery Tiger",
          price: 50,
          verification_status: "COMMUNITY_VERIFIED",
        }),
        slab({ courier_name: "Pathao", price: 70 }),
      ],
      { ...insideDhaka, codAmount: 0 },
    );

    expect(quotes[0].courier_name).toBe("Pathao");
    expect(quotes.find((quote) => quote.courier_name === "Delivery Tiger")?.rankEligible).toBe(
      false,
    );
  });

  it("marks extrapolated verified pricing as estimated", () => {
    const quote = slab();
    expect(confidenceLabel(quote, true).label).toBe("Estimated");
  });
});

describe("mergeLiveRateQuotes", () => {
  it("prefers a successful live quote over the stored slab", () => {
    const quotes = mergeLiveRateQuotes(
      [slab({ price: 70 })],
      [
        {
          courier_name: "Pathao",
          deliveryCharge: 75,
          codFee: 15,
          total: 90,
          sourceUrl: "https://example.com",
          notes: "Live",
          checkedAt: "2026-12-12T12:00:00.000Z",
          rankEligible: true,
        },
      ],
      insideDhaka,
    );

    expect(quotes).toHaveLength(1);
    expect(quotes[0].total).toBe(90);
    expect(quotes[0].sourceKind).toBe("live");
  });
});

describe("inferZone", () => {
  it("classifies routes directionally", () => {
    expect(inferZone("Dhaka", "Chattogram")).toBe("OUTSIDE_DHAKA");
    expect(inferZone("Chattogram", "Dhaka")).toBe("INBOUND_DHAKA");
    expect(inferZone("Dhaka", "Savar")).toBe("SUBURBAN");
    expect(inferZone("Savar", "Dhaka")).toBe("INBOUND_DHAKA");
    expect(inferZone("Chattogram", "Sylhet")).toBe("INTER_DISTRICT");
    expect(inferZone("Chattogram", "Chattogram")).toBe("LOCAL_DISTRICT");
    expect(inferZone("Chittagong", "Chattogram")).toBe("LOCAL_DISTRICT");
    expect(inferZone("Gazipur", "Gazipur")).toBe("LOCAL_DISTRICT");
    expect(inferZone("Gazipur", "Narayanganj")).toBe("SUBURBAN_CROSS_CITY");
    expect(inferZone("Savar", "Barishal")).toBe("SUBURBAN_TO_OUTSIDE");
    expect(inferZone("Barishal", "Savar")).toBe("OUTSIDE_TO_SUBURBAN");
  });
});

describe("official rate-card reference rules", () => {
  it("keeps geographically ambiguous metro prices out of the ranking", () => {
    const quote = rankSlabQuotes(
      [
        slab({
          courier_name: "eCourier",
          price: 130,
          canonical_zone: "OUTSIDE_DHAKA",
          notes: "Reference only: Outside Dhaka Metro; district selection cannot identify thana/union.",
        }),
      ],
      { ...insideDhaka, canonicalZone: "OUTSIDE_DHAKA" },
    );

    expect(quote).toHaveLength(1);
    expect(quote[0].rankEligible).toBe(false);
  });

  it("applies a published minimum COD fee", () => {
    const quote = rankSlabQuotes(
      [
        slab({
          courier_name: "eCourier",
          price: 80,
          cod_percent: 1,
          cod_fixed_fee: 10,
        }),
      ],
      { ...insideDhaka, codAmount: 500 },
    )[0];

    expect(quote.codFee).toBe(10);
    expect(quote.total).toBe(90);
  });
});
