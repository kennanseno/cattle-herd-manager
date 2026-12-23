export const SESSION_METADATA_COOKIE = "chm_session_meta";
export const SESSION_DURATION_MS = 15 * 60 * 1000;
export const SESSION_WARNING_TIME_MS = 2 * 60 * 1000;
export const SESSION_METADATA_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface SessionMetadata {
  issuedAt: number;
  expiresAt: number;
}

export function createSessionMetadata(now = Date.now()): SessionMetadata {
  return {
    issuedAt: now,
    expiresAt: now + SESSION_DURATION_MS,
  };
}

export function serializeSessionMetadata(metadata: SessionMetadata): string {
  return encodeURIComponent(JSON.stringify(metadata));
}

function validateMetadata(metadata: Partial<SessionMetadata>): SessionMetadata | null {
  if (
    typeof metadata.issuedAt !== "number" ||
    !Number.isFinite(metadata.issuedAt) ||
    typeof metadata.expiresAt !== "number" ||
    !Number.isFinite(metadata.expiresAt) ||
    metadata.expiresAt < metadata.issuedAt
  ) {
    return null;
  }
  return { issuedAt: metadata.issuedAt, expiresAt: metadata.expiresAt };
}

export function parseSessionMetadata(value: string | undefined): SessionMetadata | null {
  if (!value) return null;

  try {
    const decoded = decodeURIComponent(value);
    const payload = decoded.includes(".") ? decoded.slice(0, decoded.indexOf(".")) : decoded;
    return validateMetadata(JSON.parse(payload) as Partial<SessionMetadata>);
  } catch {
    return null;
  }
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function serializeSignedSessionMetadata(metadata: SessionMetadata): Promise<string | null> {
  const secret = process.env.SESSION_METADATA_SECRET;
  if (!secret) return null;

  const payload = JSON.stringify(metadata);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return encodeURIComponent(`${payload}.${bytesToHex(signature)}`);
}

export async function parseSignedSessionMetadata(value: string | undefined): Promise<SessionMetadata | null> {
  const secret = process.env.SESSION_METADATA_SECRET;
  if (!value || !secret) return null;

  try {
    const decoded = decodeURIComponent(value);
    const separator = decoded.lastIndexOf(".");
    if (separator < 1) return null;

    const payload = decoded.slice(0, separator);
    const signature = decoded.slice(separator + 1);
    const metadata = validateMetadata(JSON.parse(payload) as Partial<SessionMetadata>);
    if (!metadata) return null;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const expected = new Uint8Array(signature.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) ?? []);
    const valid = await crypto.subtle.verify("HMAC", key, expected, encoder.encode(payload));
    return valid ? metadata : null;
  } catch {
    return null;
  }
}
