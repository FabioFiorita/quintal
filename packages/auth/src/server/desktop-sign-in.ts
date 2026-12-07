import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, createAuthMiddleware } from "better-auth/api";
import { deleteSessionCookie, setSessionCookie } from "better-auth/cookies";
import { escapeHtml } from "@quintal/email";
import * as z from "zod";
import { socialProviders, type SocialProvider } from "../contracts/schemas.ts";
import { localeFrom, type AccountEmailLocale } from "./email.ts";
import {
  accountPage,
  accountPageIcon,
  accountPageResponse,
  type AccountPageBrand,
} from "./page.ts";

export const desktopSignInPaths = {
  start: "/api/auth/desktop-sign-in/start",
  finish: "/api/auth/desktop-sign-in/finish",
  token: "/api/auth/desktop-sign-in/token",
} as const;

export const desktopSignInLifetimes = { flowMs: 15 * 60_000, codeMs: 5 * 60_000 } as const;

const randomValue = /^[\w-]{43,128}$/;
const flowPrefix = "desktop-sign-in-flow:";
const codePrefix = "desktop-sign-in-code:";
const signedInPrefix = "desktop-sign-in-user:";

const flowSchema = z.object({ state: z.string(), challenge: z.string() });
const codeSchema = z.object({ userId: z.string(), challenge: z.string() });

export type DesktopSignInOutcome = "signed_in" | "failed" | "expired";
export type DesktopSignInPage = (
  request: Request,
  outcome: DesktopSignInOutcome,
  returnLink: string | undefined,
) => Response;

export type StartSocialSignIn = (
  body: { provider: SocialProvider; callbackURL: string; errorCallbackURL: string },
  headers: Headers,
) => Promise<{ url: string; cookies: string[] }>;

export interface DesktopSignInOptions {
  returnTo: string;
  page: DesktopSignInPage;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCodePoint(...bytes))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

export async function codeChallenge(verifier: string) {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return btoa(String.fromCodePoint(...digest))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

function returnLink(returnTo: string, values: Record<string, string>) {
  const link = new URL(returnTo);
  for (const [name, value] of Object.entries(values)) link.searchParams.set(name, value);
  return link.href;
}

export function desktopSignIn(
  { returnTo, page }: DesktopSignInOptions,
  startSocial: StartSocialSignIn,
): BetterAuthPlugin {
  return {
    id: "desktop-sign-in",
    hooks: {
      after: [
        {
          matcher: (context) => context.path?.startsWith("/callback/") ?? false,
          handler: createAuthMiddleware(async (ctx) => {
            const created = ctx.context.newSession;
            const location = URL.parse(
              ctx.context.responseHeaders?.get("location") ?? "",
              ctx.context.baseURL,
            );
            const flow = location?.searchParams.get("flow");
            if (!created || location?.pathname !== desktopSignInPaths.finish || !flow) return;
            const { internalAdapter, authCookies, secret } = ctx.context;
            await internalAdapter.deleteSession(created.session.token);
            const before = await ctx.getSignedCookie(authCookies.sessionToken.name, secret);
            const kept = before ? await internalAdapter.findSession(before) : null;
            if (kept) await setSessionCookie(ctx, kept);
            else deleteSessionCookie(ctx);
            if (!(await internalAdapter.findVerificationValue(`${flowPrefix}${flow}`))) return;
            await internalAdapter.createVerificationValue({
              identifier: `${signedInPrefix}${flow}`,
              value: created.user.id,
              expiresAt: new Date(Date.now() + desktopSignInLifetimes.flowMs),
            });
          }),
        },
      ],
    },
    endpoints: {
      desktopSignInStart: createAuthEndpoint(
        "/desktop-sign-in/start",
        {
          method: "GET",
          query: z.object({
            provider: z.enum(socialProviders),
            state: z.string().regex(randomValue),
            code_challenge: z.string().regex(randomValue),
          }),
        },
        async (ctx) => {
          const flow = randomToken();
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: `${flowPrefix}${flow}`,
            value: JSON.stringify({
              state: ctx.query.state,
              challenge: ctx.query.code_challenge,
            } satisfies z.infer<typeof flowSchema>),
            expiresAt: new Date(Date.now() + desktopSignInLifetimes.flowMs),
          });
          const finish = `${desktopSignInPaths.finish}?flow=${flow}`;
          const { url, cookies } = await startSocial(
            {
              provider: ctx.query.provider,
              callbackURL: finish,
              errorCallbackURL: `${finish}&failed=1`,
            },
            new Headers(ctx.headers),
          );
          const answer = new Response(null, { status: 302, headers: { location: url } });
          for (const cookie of cookies) answer.headers.append("set-cookie", cookie);
          return answer;
        },
      ),
      desktopSignInFinish: createAuthEndpoint(
        "/desktop-sign-in/finish",
        {
          method: "GET",
          query: z.object({ flow: z.string().regex(randomValue), failed: z.string().optional() }),
          requireRequest: true,
        },
        async (ctx) => {
          const request = ctx.request as Request;
          const { internalAdapter } = ctx.context;
          const stored = await internalAdapter.consumeVerificationValue(
            `${flowPrefix}${ctx.query.flow}`,
          );
          const flow = stored ? flowSchema.safeParse(JSON.parse(stored.value)) : undefined;
          if (!flow?.success) return page(request, "expired", undefined);
          const { state, challenge } = flow.data;
          const signedIn = await internalAdapter.consumeVerificationValue(
            `${signedInPrefix}${ctx.query.flow}`,
          );
          if (ctx.query.failed !== undefined || !signedIn) {
            return page(request, "failed", returnLink(returnTo, { state, error: "failed" }));
          }
          const code = randomToken();
          await internalAdapter.createVerificationValue({
            identifier: `${codePrefix}${code}`,
            value: JSON.stringify({
              userId: signedIn.value,
              challenge,
            } satisfies z.infer<typeof codeSchema>),
            expiresAt: new Date(Date.now() + desktopSignInLifetimes.codeMs),
          });
          return page(request, "signed_in", returnLink(returnTo, { code, state }));
        },
      ),
      desktopSignInToken: createAuthEndpoint(
        "/desktop-sign-in/token",
        {
          method: "POST",
          body: z.object({
            code: z.string().regex(randomValue),
            code_verifier: z.string().regex(randomValue),
          }),
        },
        async (ctx) => {
          const stored = await ctx.context.internalAdapter.consumeVerificationValue(
            `${codePrefix}${ctx.body.code}`,
          );
          const code = stored ? codeSchema.safeParse(JSON.parse(stored.value)) : undefined;
          if (
            !code?.success ||
            (await codeChallenge(ctx.body.code_verifier)) !== code.data.challenge
          ) {
            throw new APIError("BAD_REQUEST", {
              code: "INVALID_CODE",
              message: "This sign-in code is wrong, used or expired.",
            });
          }
          const session = await ctx.context.internalAdapter.createSession(code.data.userId);
          return ctx.json({ token: session.token });
        },
      ),
    },
  };
}

export type DesktopSignInWording =
  | "desktopSignIn.signedIn.title"
  | "desktopSignIn.signedIn.lead"
  | "desktopSignIn.open"
  | "desktopSignIn.failed.title"
  | "desktopSignIn.failed.lead"
  | "desktopSignIn.expired.title"
  | "desktopSignIn.expired.lead";

export type TranslateDesktopSignIn = (
  locale: AccountEmailLocale,
  key: DesktopSignInWording,
) => string;

const pageWording = {
  signed_in: {
    title: "desktopSignIn.signedIn.title",
    lead: "desktopSignIn.signedIn.lead",
    icon: "done",
  },
  failed: {
    title: "desktopSignIn.failed.title",
    lead: "desktopSignIn.failed.lead",
    icon: "expired",
  },
  expired: {
    title: "desktopSignIn.expired.title",
    lead: "desktopSignIn.expired.lead",
    icon: "expired",
  },
} as const;

const returnButtonStyles = `
a.button {
  display: block;
  height: 48px;
  margin-top: 24px;
  border-radius: 10px;
  background: var(--mark);
  color: var(--on-mark);
  font-size: 16px;
  font-weight: 600;
  line-height: 48px;
  text-decoration: none;
}
a.button:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
`;

export function desktopSignInPage({
  translate,
  brand,
}: {
  translate: TranslateDesktopSignIn;
  brand: AccountPageBrand;
}): DesktopSignInPage {
  return (request, outcome, link) => {
    const locale = localeFrom(request.headers.get("accept-language"));
    const t = (key: DesktopSignInWording) => escapeHtml(translate(locale, key));
    const title = t(pageWording[outcome].title);
    const href = link === undefined ? undefined : escapeHtml(link);
    const open = href ? `<a class="button" href="${href}">${t("desktopSignIn.open")}</a>` : "";
    const html = accountPage({
      locale,
      brand,
      title,
      styles: returnButtonStyles,
      body: `<div class="card ${outcome === "signed_in" ? "confirmed" : "expired"}">
${accountPageIcon(pageWording[outcome].icon)}
<h1>${title}</h1>
<p>${t(pageWording[outcome].lead)}</p>
${open}
</div>`,
    }).replace(
      "</head>",
      href ? `<meta http-equiv="refresh" content="0;url=${href}">\n</head>` : "</head>",
    );
    return accountPageResponse(html);
  };
}
