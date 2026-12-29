import { codeChallenge as hashOf, randomToken } from "@quintal/auth/server";

export { hashOf };

export async function newSecret() {
  const secret = randomToken();
  return { secret, hash: await hashOf(secret) };
}

export const later = (now: string, seconds: number) =>
  new Date(Date.parse(now) + seconds * 1000).toISOString();

const hostLetters = "abcdefghijklmnopqrstuvwxyz234567";

export const randomLabel = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(26)), (byte) => hostLetters[byte % 32]).join("");
