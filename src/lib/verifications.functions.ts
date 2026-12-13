import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callServerRpc } from "@/integrations/supabase/client.server";

function checkAdmin(passphrase: string) {
  const expected = process.env.ADMIN_PASSPHRASE;
  if (!expected) throw new Error("ADMIN_PASSPHRASE is not configured");
  if (passphrase !== expected) throw new Error("Unauthorized");
}

export interface RateVerification {
  id: string;
  slab_id: string | null;
  courier_name: string;
  zone: string | null;
  weight: number | null;
  submitted_price: number | null;
  evidence_url: string | null;
  submitter_contact: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected" | "merged";
  created_at: string;
}

const submitSchema = z.object({
  slab_id: z.string().uuid().nullable().optional(),
  courier_name: z.string().min(1, "Courier name is required").max(100, "Courier name is too long"),
  zone: z.string().max(100, "Zone is too long").nullable().optional(),
  weight: z.number().min(0).max(1000, "Weight must be 1000 kg or less").nullable().optional(),
  submitted_price: z
    .number()
    .min(0, "Price cannot be negative")
    .max(1000000, "Price is too large")
    .nullable()
    .optional(),
  evidence_url: z
    .string()
    .max(500, "Evidence URL is too long")
    .url("Evidence link must be a valid URL (https://…)")
    .refine((val) => /^https:\/\//i.test(val), {
      message: "Evidence URL must start with https://",
    })
    .nullable()
    .optional(),
  submitter_contact: z.string().max(200, "Contact is too long").nullable().optional(),
  notes: z.string().max(2000, "Notes must be 2000 characters or fewer").nullable().optional(),
  website: z.string().max(0, "Spam detected").optional(),
});

export const submitVerification = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const parsed = submitSchema.safeParse(input);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Invalid submission";
      throw new Error(msg);
    }
    const { website: _hp, ...rest } = parsed.data;
    return rest;
  })
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      getRequestHeader("cf-connecting-ip") ??
      getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    await callServerRpc(
      "submit_rate_verification",
      {
        p_slab_id: data.slab_id,
        p_courier_name: data.courier_name,
        p_zone: data.zone,
        p_weight: data.weight,
        p_submitted_price: data.submitted_price,
        p_evidence_url: data.evidence_url,
        p_submitter_contact: data.submitter_contact,
        p_notes: data.notes,
      },
      ip,
    );
    return { ok: true };
  });

export const listVerifications = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string }) => input)
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    const verifications = await callServerRpc<RateVerification[]>(
      "admin_list_rate_verifications",
      { p_passphrase: data.passphrase },
    );
    return { verifications: verifications ?? [] };
  });

export const updateVerificationStatus = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        passphrase: z.string(),
        id: z.string().uuid(),
        status: z.enum(["pending", "approved", "rejected", "merged"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    await callServerRpc("admin_update_verification_status", {
      p_passphrase: data.passphrase,
      p_id: data.id,
      p_status: data.status,
    });
    return { ok: true };
  });
