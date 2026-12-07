export const signInProviders = ["apple", "google"];
export const signInLifetimeMs = 10 * 60_000;

const startPath = "/api/auth/desktop-sign-in/start";
const tokenPath = "/api/auth/desktop-sign-in/token";
const longestToken = 4096;

/** @typedef {"signed_in" | "failed" | "cancelled"} SignInOutcome */

/** @param {Uint8Array} bytes */
function base64url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

function randomValue() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

/** @param {string} verifier */
async function challengeFor(verifier) {
  return base64url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))),
  );
}

/** @param {string} link */
export function isSignInLink(link) {
  const url = URL.parse(link);
  return url !== null && url.protocol === "tastik:" && url.host === "sign-in";
}

/** @param {unknown} provider */
export function isSignInProvider(provider) {
  return typeof provider === "string" && signInProviders.includes(provider);
}

/** @param {{ server: string, openInBrowser: (url: string) => unknown, send: (url: string, init: RequestInit) => Promise<Response>, keep: (token: string) => Promise<void>, now: () => number }} options */
export function desktopSignIn({ server, openInBrowser, send, keep, now }) {
  /** @type {{ state: string, verifier: string, startedAt: number, settle: (outcome: SignInOutcome) => void } | undefined} */
  let pending;

  /** @param {string} code @param {string} verifier */
  async function trade(code, verifier) {
    try {
      const answer = await send(new URL(tokenPath, server).href, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, code_verifier: verifier }),
      });
      if (!answer.ok) return "failed";
      const { token } = /** @type {{ token?: unknown }} */ (await answer.json());
      if (typeof token !== "string" || token.length === 0 || token.length > longestToken) {
        return "failed";
      }
      await keep(token);
      return "signed_in";
    } catch (error) {
      console.error("Couldn't finish signing in", error);
      return "failed";
    }
  }

  return {
    /**
     * @param {string} provider
     * @returns {Promise<SignInOutcome>}
     */
    async start(provider) {
      pending?.settle("cancelled");
      const state = randomValue();
      const verifier = randomValue();
      const address = new URL(startPath, server);
      address.search = new URLSearchParams({
        provider,
        state,
        code_challenge: await challengeFor(verifier),
      }).toString();
      /** @type {Promise<SignInOutcome>} */
      const outcome = new Promise((resolve) => {
        const flow = {
          state,
          verifier,
          startedAt: now(),
          /** @param {SignInOutcome} result */
          settle(result) {
            if (pending === flow) pending = undefined;
            resolve(result);
          },
        };
        pending = flow;
      });
      try {
        await openInBrowser(address.href);
      } catch (error) {
        console.error("Couldn't open the browser to sign in", error);
        pending?.settle("failed");
      }
      return outcome;
    },
    cancel() {
      pending?.settle("cancelled");
    },
    /** @param {string} link */
    async finish(link) {
      const url = URL.parse(link);
      const flow = pending;
      if (!url || !flow || url.searchParams.get("state") !== flow.state) return;
      pending = undefined;
      const code = url.searchParams.get("code");
      const late = now() - flow.startedAt > signInLifetimeMs;
      flow.settle(code && !late ? await trade(code, flow.verifier) : "failed");
    },
  };
}
