import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callServerRpc } from "@/integrations/supabase/client.server";

const reportSchema = z.object({
  courier_name: z.string().min(1).max(100),
  zone: z.string().max(100).optional().nullable(),
  issue: z.string().min(3).max(2000),
  actual_amount: z.number().min(0).max(1000000).optional().nullable(),
  user_weight: z.number().min(0).max(1000).optional().nullable(),
  user_cod_amount: z.number().min(0).max(10000000).optional().nullable(),
  screenshot_note: z.string().max(1000).optional().nullable(),
  reporter_contact: z.string().max(200).optional().nullable(),
  website: z.string().max(0, "Spam detected").optional(),
});

export const submitRateReport = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const parsed = reportSchema.safeParse(input);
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
      "submit_rate_report",
      {
        p_courier_name: data.courier_name,
        p_zone: data.zone,
        p_issue: data.issue,
        p_actual_amount: data.actual_amount,
        p_user_weight: data.user_weight,
        p_user_cod_amount: data.user_cod_amount,
        p_screenshot_note: data.screenshot_note,
        p_reporter_contact: data.reporter_contact,
      },
      ip,
    );
    return { ok: true };
  });
