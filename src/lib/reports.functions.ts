import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callServerRpc } from "@/integrations/supabase/client.server";

function checkAdmin(passphrase: string) {
  const expected = process.env.ADMIN_PASSPHRASE;
  if (!expected) throw new Error("ADMIN_PASSPHRASE is not configured");
  if (passphrase !== expected) throw new Error("Unauthorized");
}

export interface RateReport {
  id: string;
  courier_name: string;
  zone: string | null;
  issue: string;
  actual_amount: number | null;
  user_weight: number | null;
  user_cod_amount: number | null;
  screenshot_note: string | null;
  reporter_contact: string | null;
  reviewed: boolean;
  created_at: string;
}

export const listRateReports = createServerFn({ method: "POST" })
  .validator((input: { passphrase: string }) => input)
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    const reports = await callServerRpc<RateReport[]>("admin_list_rate_reports", {
      p_passphrase: data.passphrase,
    });
    return { reports: reports ?? [] };
  });

export const markReportReviewed = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        passphrase: z.string(),
        id: z.string().uuid(),
        reviewed: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkAdmin(data.passphrase);
    await callServerRpc("admin_mark_report_reviewed", {
      p_passphrase: data.passphrase,
      p_id: data.id,
      p_reviewed: data.reviewed,
    });
    return { ok: true };
  });
