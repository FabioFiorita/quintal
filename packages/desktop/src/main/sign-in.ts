import {
  desktopSignInPaths,
  socialProviders,
  type BrowserSignInOutcome,
  type SocialProvider,
} from "@quintal/auth/contracts";
import { z } from "zod";
import { tokenSchema } from "./session.ts";

export const providerSchema = z.enum(socialProviders);

const answerSchema = z.object({ token: tokenSchema });

const base64url = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

const randomValue = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

async function challengeFor(verifier: string) {
  return base64url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))),
  );
}

export function isSignInLink(scheme: string, link: string) {
  const url = URL.parse(link);
  return url?.protocol === `${scheme}:` && url.host === "sign-in";
}

interface Pending {
  readonly state: string;
  readonly verifier: string;
  settle(outcome: BrowserSignInOutcome): void;
}

export function desktopSignIn({
  server,
  openInBrowser,
  send,
  keep,
}: {
  server: string;
  openInBrowser: (url: string) => unknown;
  send: (url: string, init: RequestInit) => Promise<Response>;
  keep: (token: string) => Promise<void>;
}) {
  let pending: Pending | undefined;

  async function trade(code: string, verifier: string): Promise<BrowserSignInOutcome> {
    try {
      const answer = await send(new URL(desktopSignInPaths.token, server).href, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, code_verifier: verifier }),
      });
      if (!answer.ok) return "failed";
      const { data } = answerSchema.safeParse(await answer.json());
      if (!data) return "failed";
      await keep(data.token);
      return "signed_in";
    } catch (error) {
      console.error("Couldn't finish signing in", error);
      return "failed";
    }
  }

  return {
    async start(provider: SocialProvider) {
      pending?.settle("cancelled");
      const state = randomValue();
      const verifier = randomValue();
      const address = new URL(desktopSignInPaths.start, server);
      address.search = new URLSearchParams({
        provider,
        state,
        code_challenge: await challengeFor(verifier),
      }).toString();
      const outcome = new Promise<BrowserSignInOutcome>((resolve) => {
        const flow: Pending = {
          state,
          verifier,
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
    async finish(link: string) {
      const url = URL.parse(link);
      const flow = pending;
      if (!url || !flow || url.searchParams.get("state") !== flow.state) return;
      pending = undefined;
      const code = url.searchParams.get("code");
      flow.settle(code ? await trade(code, flow.verifier) : "failed");
    },
  };
}
