import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCarryBeeZoneChoices } from "@/lib/courier-providers/carrybee.server";
import { getRedxAreaChoices } from "@/lib/courier-providers/redx.server";
import { findLocation, normalizedProviderLocalityKey } from "@/lib/locations";

const inputSchema = z.object({ district: z.string().min(1).max(100) });

export const getCourierAddressOptions = createServerFn({ method: "GET" })
  .validator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }) => {
    const location = findLocation(data.district);
    if (!location) throw new Error("Choose a supported Bangladesh district");
    const district = location.name;
    const [redxResult, carryBeeResult] = await Promise.allSettled([
      getRedxAreaChoices(district),
      getCarryBeeZoneChoices(district),
    ]);
    const optionMap = new Map<
      string,
      {
        name: string;
        redxPickupAvailable: boolean;
        redxDeliveryAvailable: boolean;
        carryBeeAvailable: boolean;
      }
    >();
    if (redxResult.status === "fulfilled") {
      for (const area of redxResult.value) {
        const key = normalizedProviderLocalityKey(area.name, district);
        const option = optionMap.get(key) ?? {
          name: area.name,
          redxPickupAvailable: false,
          redxDeliveryAvailable: false,
          carryBeeAvailable: false,
        };
        option.redxPickupAvailable = area.pickupAvailable;
        option.redxDeliveryAvailable = area.deliveryAvailable;
        optionMap.set(key, option);
      }
    }
    if (carryBeeResult.status === "fulfilled") {
      for (const zone of carryBeeResult.value) {
        const key = normalizedProviderLocalityKey(zone.name, district);
        const option = optionMap.get(key) ?? {
          name: zone.name,
          redxPickupAvailable: false,
          redxDeliveryAvailable: false,
          carryBeeAvailable: false,
        };
        option.carryBeeAvailable = true;
        optionMap.set(key, option);
      }
    }
    return {
      district,
      options: [...optionMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
      providerStatus: {
        REDX: redxResult.status === "fulfilled" ? "available" : "unavailable",
        CarryBee: carryBeeResult.status === "fulfilled" ? "available" : "unavailable",
      },
    };
  });
