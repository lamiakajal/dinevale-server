import { createPublicKey, type JsonWebKey, type KeyObject } from "node:crypto";
import { env } from "../config/env";

type Jwk = JsonWebKey & { kid?: string };

const JWKS_URL = `${env.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/jwks`;
const CACHE_MS = 10 * 60 * 1000;
const REFETCH_GAP_MS = 30 * 1000;

let keys = new Map<string, KeyObject>();
let fetchedAt = 0;

async function loadKeys() {
  const response = await fetch(JWKS_URL, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw new Error(`JWKS request failed with status ${response.status}`);
  }

  const body = (await response.json()) as { keys: Jwk[] };
  const next = new Map<string, KeyObject>();

  for (const jwk of body.keys) {
    if (!jwk.kid) continue;
    next.set(jwk.kid, createPublicKey({ key: jwk, format: "jwk" }));
  }

  keys = next;
  fetchedAt = Date.now();
}

export async function getSigningKey(kid: string) {
  if (Date.now() - fetchedAt > CACHE_MS) {
    try {
      await loadKeys();
    } catch (error) {
      // keep serving the cached keys if the auth app is briefly unreachable
      if (keys.size === 0) throw error;
    }
  }

  let key = keys.get(kid);

  // an unknown key id usually means the keys were rotated
  if (!key && Date.now() - fetchedAt > REFETCH_GAP_MS) {
    await loadKeys();
    key = keys.get(kid);
  }

  return key;
}
