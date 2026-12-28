import { createHmac, timingSafeEqual } from "node:crypto";

function sameText(one: string, other: string) {
  const [a, b] = [Buffer.from(one), Buffer.from(other)];
  return a.length === b.length && timingSafeEqual(a, b);
}

export const isToken = (token: string, given: string) => sameText(given, token);

const signatureOf = (token: string, purpose: string, expires: string) =>
  createHmac("sha256", token).update(`${purpose}\n${expires}`).digest("hex");

export function signPass(token: string, purpose: string, expiresAt: string) {
  const expires = String(Date.parse(expiresAt));
  return `${expires}.${signatureOf(token, purpose, expires)}`;
}

export function isPass(token: string, purpose: string, given: string, now: string) {
  const [expires = "", signature = ""] = given.split(".");
  return (
    sameText(signature, signatureOf(token, purpose, expires)) && Number(expires) > Date.parse(now)
  );
}

export const sessionPurpose = "session";
export const mediaPurpose = (topicId: string) => `media ${topicId}`;

export const later = (now: string, hours: number) =>
  new Date(Date.parse(now) + hours * 60 * 60 * 1000).toISOString();
