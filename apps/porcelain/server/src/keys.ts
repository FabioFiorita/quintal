import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { z } from "zod";
import { later } from "./secrets.ts";

const algorithm = "HS256";
const secondsToKnock = 60;
const secondsShown = 12 * 60 * 60;
const media = "media";

const ticketSchema = z.object({ topicId: z.uuid(), sessionId: z.string() });

export type ServerKeys = ReturnType<typeof serverKeys>;

const text = new TextEncoder();

const signed = (payload: JWTPayload, key: string, expiresAt: string) =>
  new SignJWT(payload)
    .setProtectedHeader({ alg: algorithm })
    .setExpirationTime(new Date(expiresAt))
    .sign(text.encode(key));

export function serverKeys(secret: string) {
  async function keyFor(purpose: string) {
    const hmac = { name: "HMAC", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("raw", text.encode(secret), hmac, false, ["sign"]);
    const made = await crypto.subtle.sign("HMAC", key, text.encode(purpose));
    return Array.from(new Uint8Array(made), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  const doorKey = (computerId: string) => keyFor(`door ${computerId}`);

  return {
    doorKey,
    knock: async ({ id, host }: { id: string; host: string }, now: string) =>
      signed({ aud: host }, await doorKey(id), later(now, secondsToKnock)),
    async ticket(shown: z.infer<typeof ticketSchema>, now: string) {
      const expiresAt = later(now, secondsShown);
      return { ticket: await signed(shown, await keyFor(media), expiresAt), expiresAt };
    },
    async readTicket(ticket: string, now: string) {
      const options = { algorithms: [algorithm], currentDate: new Date(now) };
      const read = await jwtVerify(ticket, text.encode(await keyFor(media)), options).catch(
        () => undefined,
      );
      return ticketSchema.safeParse(read?.payload).data;
    },
  };
}
