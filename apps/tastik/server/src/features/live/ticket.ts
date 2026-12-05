import type { LiveAccess, LiveTickets, SignedLiveAccess } from "./domain.ts";

const purpose = "tastik live ticket";
const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const binary = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function signingKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`${purpose}\n${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signTicket(secret: string, access: SignedLiveAccess) {
  const payload = base64Url(
    encoder.encode(JSON.stringify([access.listId, access.accountId, access.expiresAt])),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    encoder.encode(payload),
  );
  return `${payload}.${base64Url(new Uint8Array(signature))}`;
}

function accessIn(payload: string): SignedLiveAccess | undefined {
  const fields: unknown = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
  if (!Array.isArray(fields) || fields.length !== 3) return undefined;
  const [listId, accountId, expiresAt] = fields;
  if (typeof listId !== "string" || typeof accountId !== "string") return undefined;
  if (typeof expiresAt !== "string") return undefined;
  return { listId, accountId, expiresAt };
}

async function readTicket(
  secret: string,
  ticket: string,
  now: string,
): Promise<LiveAccess | undefined> {
  const [payload, signature, ...rest] = ticket.split(".");
  if (!payload || !signature || rest.length > 0) return undefined;
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(signature),
      encoder.encode(payload),
    );
    if (!valid) return undefined;
    const access = accessIn(payload);
    if (!access || Date.parse(access.expiresAt) <= Date.parse(now)) return undefined;
    return { listId: access.listId, accountId: access.accountId };
  } catch {
    return undefined;
  }
}

export function liveTickets(secret: string): LiveTickets {
  return {
    sign: (access) => signTicket(secret, access),
    read: (ticket, now) => readTicket(secret, ticket, now),
  };
}
