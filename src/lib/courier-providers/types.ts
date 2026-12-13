import type { LiveRateQuote } from "@/lib/courier";

export interface NormalizedCourierAddress {
  country: "BD";
  district: string;
  locality: string;
}

export interface LiveQuoteInput {
  pickup: NormalizedCourierAddress;
  destination: NormalizedCourierAddress;
  weight: number;
  codAmount: number;
}

export interface ProviderResult {
  quote: LiveRateQuote | null;
  error?: string;
}
