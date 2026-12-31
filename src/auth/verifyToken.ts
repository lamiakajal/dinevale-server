import { verify } from "node:crypto";
import { env } from "../config/env";
import { HttpError } from "../utils/httpError";
import { getSigningKey } from "./jwks";

type Header = { alg?: string; kid?: string };

export type TokenClaims = {
  iss?: string;
  sub?: string;
  id?: string;
  email?: string;
  exp?: number;
  nbf?: number;
};

const CLOCK_TOLERANCE_SECONDS = 5;
const expectedIssuer = env.BETTER_AUTH_URL.replace(/\/$/, "");

const unauthorized = (message: string) => new HttpError(401, message);

function decodePart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
}

export async function verifyAccessToken(token: string): Promise<TokenClaims> {
  const parts = token.split(".");
  if (parts.length !== 3) throw unauthorized("The token is malformed");

  let header: Header;
  let claims: TokenClaims;
  try {
    header = decodePart<Header>(parts[0]);
    claims = decodePart<TokenClaims>(parts[1]);
  } catch {
    throw unauthorized("The token is malformed");
  }

  if (!header.kid) throw unauthorized("The token has no key id");

  const key = await getSigningKey(header.kid);
  if (!key) throw unauthorized("The token was signed with an unknown key");

  const data = Buffer.from(`${parts[0]}.${parts[1]}`);
  const signature = Buffer.from(parts[2], "base64url");

  let valid: boolean;
  switch (header.alg) {
    case "EdDSA":
      valid = verify(null, data, key, signature);
      break;
    case "RS256":
      valid = verify("RSA-SHA256", data, key, signature);
      break;
    case "ES256":
      valid = verify("SHA256", data, { key, dsaEncoding: "ieee-p1363" }, signature);
      break;
    default:
      throw unauthorized("The token uses an unsupported algorithm");
  }
  if (!valid) throw unauthorized("The token signature is invalid");

  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp + CLOCK_TOLERANCE_SECONDS < now) {
    throw unauthorized("The token has expired");
  }
  if (typeof claims.nbf === "number" && claims.nbf - CLOCK_TOLERANCE_SECONDS > now) {
    throw unauthorized("The token is not valid yet");
  }
  if (claims.iss?.replace(/\/$/, "") !== expectedIssuer) {
    throw unauthorized("The token was issued by an unknown party");
  }

  return claims;
}
