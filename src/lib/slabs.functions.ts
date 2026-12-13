import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callServerRpc } from "@/integrations/supabase/client.server";
import type { CourierRateSlab } from "@/lib/courier";

function checkAdmin(passphrase: string) {
  const expected = process.env.ADMIN_PASSPHRASE;
  if (!expected) {
    throw new Error("ADMIN_PASSPHRASE is not configured");
  }
  if (passphrase !== expected) {
    throw new Error("Unauthorized");
  }
}

const slabSchema = z.object({
  courier_name: z.string().min(1).max(100),
  zone: z.string().min(1).max(100),
  canonical_zone: z
    .enum([
      "INSIDE_DHAKA",
      "SUBURBAN",
      "OUTSIDE_DHAKA",
      "INTER_DISTRICT",
      "INBOUND_DHAKA",
      "LOCAL_DISTRICT",
      "SUBURBAN_CROSS_CITY",
      "SUBURBAN_TO_OUTSIDE",
      "OUTSIDE_TO_SUBURBAN",
    ])
    .default("INSIDE_DHAKA"),
  min_weight: z.number().min(0).max(1000),
  max_weight: z.number().min(0).max(1000),
  price: z.number().min(0).max(1000000),
  cod_percent: z.number().min(0).max(100),
  cod_fixed_fee: z.number().min(0).max(100000),
  extra_kg_price: z.number().min(0).max(100000).default(0),
  min_charge: z.number().min(0).max(100000).default(0),
  estimated_delivery_time: z.string().max(100).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  source_url: z
    .string()
    .max(500)
    .refine((v) => /^https:\/\//i.test(v), {
      message: "Source URL must start with https://",
    })
    .nullable()
    .optional(),
  source_type: z.string().max(50).nullable().optional(),
  verification_status: z
    .enum(["VERIFIED", "COMMUNITY_VERIFIED", "ESTIMATED", "OUTDATED", "DISPUTED"])
    .default("ESTIMATED"),
  confidence_score: z.number().min(0).max(1).default(0.35),
  estimated_flag: z.boolean().default(true),
  verified_by: z.string().max(200).nullable().optional(),
  last_verified_date: z.string().nullable().optional(),
  active: z.boolean(),
});

export const listAllSlabs = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string }) => input)
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    const slabs = await callServerRpc<CourierRateSlab[]>("admin_list_slabs", {
      p_passphrase: data.passphrase,
    });
    return { slabs: slabs ?? [] };
  });

export const upsertSlab = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string; id?: string; slab: unknown }) => ({
    passphrase: String(input.passphrase),
    id: input.id,
    slab: slabSchema.parse(input.slab),
  }))
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    if (data.slab.max_weight <= data.slab.min_weight) {
      throw new Error("max_weight must be greater than min_weight");
    }

    await callServerRpc("admin_upsert_slab", {
      p_passphrase: data.passphrase,
      p_id: data.id ?? null,
      p_slab: data.slab,
    });
    return { ok: true };
  });

export const deleteSlab = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string; id: string }) => input)
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    await callServerRpc("admin_delete_slab", {
      p_passphrase: data.passphrase,
      p_id: data.id,
    });
    return { ok: true };
  });

export const toggleSlabActive = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string; id: string; active: boolean }) => input)
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    await callServerRpc("admin_toggle_slab", {
      p_passphrase: data.passphrase,
      p_id: data.id,
      p_active: data.active,
    });
    return { ok: true };
  });
