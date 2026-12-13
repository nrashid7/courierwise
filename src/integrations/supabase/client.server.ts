import { createClient } from "@supabase/supabase-js";

function createSupabaseServerClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    const missing = [
      ...(!supabaseUrl ? ["SUPABASE_URL"] : []),
      ...(!publishableKey ? ["SUPABASE_PUBLISHABLE_KEY"] : []),
    ];
    throw new Error(`Missing Supabase environment variable(s): ${missing.join(", ")}.`);
  }

  return createClient(supabaseUrl, publishableKey, {
    global: {
      headers: process.env.SUPABASE_PROXY_SECRET
        ? { "x-courierwise-proxy": process.env.SUPABASE_PROXY_SECRET }
        : {},
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let serverClient: ReturnType<typeof createSupabaseServerClient> | undefined;

export const supabaseServer = new Proxy(
  {} as ReturnType<typeof createSupabaseServerClient>,
  {
    get(_, prop, receiver) {
      if (!serverClient) serverClient = createSupabaseServerClient();
      return Reflect.get(serverClient, prop, receiver);
    },
  },
);

export async function callServerRpc<T = unknown>(
  name: string,
  params: Record<string, unknown>,
  clientIp?: string | null,
): Promise<T> {
  const rpcParams = clientIp === undefined ? params : { ...params, p_ip: clientIp };
  const { data, error } = await supabaseServer.rpc(
    name,
    rpcParams,
  );

  if (error) throw new Error(error.message);
  return data as T;
}
