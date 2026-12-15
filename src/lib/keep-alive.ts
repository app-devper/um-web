import { sessionRefused } from "./api";

export type KeepAliveResult = { kind: "renewed"; token: string } | { kind: "refused" } | { kind: "kept" };

/**
 * Renews the session once. Only a 401 ends it: after a network failure or a 5xx
 * the token is still valid and the next tick tries again. An answer for a token
 * that is no longer the stored one (logout, new sign-in) changes nothing.
 */
export async function keepAliveTick(
  renew: () => Promise<string>,
  storedToken: () => string | null
): Promise<KeepAliveResult> {
  const sent = storedToken();
  try {
    const token = await renew();
    return storedToken() === sent ? { kind: "renewed", token } : { kind: "kept" };
  } catch (err) {
    if (storedToken() !== sent && storedToken() !== null) return { kind: "kept" };
    if (sessionRefused(err)) return { kind: "refused" };
    console.warn("keep-alive failed, will retry", err instanceof Error ? err.message : err);
    return { kind: "kept" };
  }
}
