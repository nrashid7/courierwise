const USER_AGENT =
  "CourierWise/1.0 (public rate verification)";

export async function fetchPublic(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8_000,
) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json, text/html;q=0.9",
      "User-Agent": USER_AGENT,
      ...init.headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Official rate source returned HTTP ${response.status}`);
  }

  return response;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Official rate source failed";
}
