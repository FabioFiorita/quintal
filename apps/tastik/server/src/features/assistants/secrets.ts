import { codeChallenge, randomToken } from "@quintal/auth/server";
import type { Secrets } from "./domain.ts";

export const webCryptoSecrets: Secrets = {
  newSecret: randomToken,
  async hash(secret) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  },
  pkceChallenge: codeChallenge,
};
