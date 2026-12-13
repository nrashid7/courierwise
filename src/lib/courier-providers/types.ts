import type { LiveRateQuote } from "@/lib/courier";

export interface LiveQuoteInput {
  pickup: string;
  destination: string;
  weight: number;
  codAmount: number;
}

export interface ProviderResult {
  quote: LiveRateQuote | null;
  error?: string;
}
