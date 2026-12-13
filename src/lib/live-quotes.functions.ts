import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCarryBeeQuote } from "@/lib/courier-providers/carrybee.server";
import { getRedxQuote } from "@/lib/courier-providers/redx.server";
import { errorMessage } from "@/lib/courier-providers/shared.server";
import { getSteadfastQuote } from "@/lib/courier-providers/steadfast.server";
import type { LiveRateQuote } from "@/lib/courier";

const inputSchema = z.object({
  pickup: z.object({
    country: z.literal("BD"),
    district: z.string().min(1).max(100),
    locality: z.string().min(1).max(120),
  }),
  destination: z.object({
    country: z.literal("BD"),
    district: z.string().min(1).max(100),
    locality: z.string().min(1).max(120),
  }),
  weight: z.number().finite().min(0.1).max(50),
  cod: z.number().finite().min(0).max(100_000),
});

const providers = [
  { name: "REDX", quote: getRedxQuote },
  { name: "CarryBee", quote: getCarryBeeQuote },
  { name: "Steadfast", quote: getSteadfastQuote },
] as const;

const liveQuoteCache = new Map<
  string,
  {
    expiresAt: number;
    value: Awaited<ReturnType<typeof loadLiveQuotes>>;
  }
>();

async function loadLiveQuotes(data: z.infer<typeof inputSchema>) {
  const results = await Promise.allSettled(
    providers.map((provider) =>
      provider.quote({
        pickup: data.pickup,
        destination: data.destination,
        weight: data.weight,
        codAmount: data.cod,
      }),
    ),
  );

  const quotes: LiveRateQuote[] = [];
  const providerErrors: Record<string, string> = {};
  results.forEach((result, index) => {
    const provider = providers[index];
    if (result.status === "fulfilled") {
      quotes.push(result.value);
    } else {
      providerErrors[provider.name] = errorMessage(result.reason);
    }
  });

  return { quotes, providerErrors };
}

export const getLiveCourierQuotes = createServerFn({ method: "POST" })
  .validator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = [
      data.pickup.district.toLowerCase(),
      data.pickup.locality.toLowerCase(),
      data.destination.district.toLowerCase(),
      data.destination.locality.toLowerCase(),
      data.weight,
      data.cod,
    ].join("|");
    const cached = liveQuoteCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const value = await loadLiveQuotes(data);
    if (liveQuoteCache.size > 500) liveQuoteCache.clear();
    liveQuoteCache.set(cacheKey, {
      expiresAt: Date.now() + 2 * 60 * 1000,
      value,
    });
    return value;
  });
