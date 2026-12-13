import { describe, expect, it } from "vitest";
import { parseCarryBeePrice, parseCarryBeeZones } from "@/lib/courier-providers/carrybee.server";
import { parseRedxDistricts, parseRedxQuote } from "@/lib/courier-providers/redx.server";
import {
  parseSteadfastDistrictIds,
  parseSteadfastQuote,
} from "@/lib/courier-providers/steadfast.server";

describe("courier provider parsers", () => {
  it("parses Steadfast district identifiers from the public calculator", () => {
    const districts = parseSteadfastDistrictIds(`
      <option value="Dhaka City" data-id="1">
      <option value="Chittagong" label="chattogram" data-id="2">
    `);

    expect(districts.get("dhakacity")).toBe("1");
    expect(districts.get("dhaka")).toBe("1");
    expect(districts.get("chittagong")).toBe("2");
    expect(districts.get("chattogram")).toBe("2");
  });

  it("parses the verified Steadfast quote payload", () => {
    const quote = parseSteadfastQuote({
      charge: 135,
      available: true,
      cod: { amount: 1500, rate: 1, charge: 14, receive: 1351 },
    });

    expect(quote.charge).toBe(135);
    expect(quote.cod?.charge).toBe(14);
  });

  it("parses CarryBee's public delivery fee", () => {
    const payload = parseCarryBeePrice({
      error: false,
      data: { delivery_fee: 70, discount: 0, total_fee: 0 },
    });
    expect(payload.data.delivery_fee).toBe(70);
  });

  it("parses CarryBee calculator zone IDs", () => {
    const zones = parseCarryBeeZones({
      error: false,
      data: { zones: [{ id: 42, name: "Adabor" }] },
    });
    expect(zones).toEqual([{ id: 42, name: "Adabor" }]);
  });

  it("parses the public REDX area tree and quote", () => {
    const districts = parseRedxDistricts({
      isError: false,
      body: {
        Divisions: [
          {
            Districts: [
              {
                nodeType: "district",
                ID: 1,
                NAME: "Dhaka",
                Areas: [
                  {
                    nodeType: "area",
                    ID: 7,
                    NAME: "Adabor",
                    IS_PICKUP_AVAILABLE: true,
                    IS_HOME_DELIVERY: true,
                  },
                ],
              },
            ],
          },
        ],
      },
    });
    const quote = parseRedxQuote({
      isError: false,
      body: { shopupCharge: 65, cod: 0, returnCharge: 0, cash: 1500 },
    });

    expect(districts.get("dhaka")?.areas[0]?.id).toBe(7);
    expect(districts.get("dhaka")?.areas[0]?.name).toBe("Adabor");
    expect(quote.body.shopupCharge).toBe(65);
  });
});
