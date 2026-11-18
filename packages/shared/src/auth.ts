import { SignJWT, jwtVerify } from "jose";
import { loadConfig } from "./config.js";

export interface AuthClaims {
  sub: string;
  company_id: string;
  role: string;
}

function requireSecret(): Uint8Array {
  const { jwtSecret } = loadConfig();
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not set");
  }
  return new TextEncoder().encode(jwtSecret);
}

export async function signToken(claims: AuthClaims): Promise<string> {
  const secret = requireSecret();
  return new SignJWT({ company_id: claims.company_id, role: claims.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secret);
}

export async function verifyToken(token: string): Promise<AuthClaims> {
  const secret = requireSecret();
  const { payload } = await jwtVerify(token, secret);
  return {
    sub: payload.sub as string,
    company_id: payload.company_id as string,
    role: payload.role as string,
  };
}
