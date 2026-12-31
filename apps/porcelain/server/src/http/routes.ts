import { cloudErrorSchema, type CloudErrorCode } from "@porcelain/contracts";
import { errorAnswers, guardedRoutes, validatedRoutes } from "@quintal/api/server";
import type { PushSender } from "@quintal/integrations/server/push";
import type { ServerErrorReporting } from "@quintal/integrations/server";
import type { AccountAppDependencies } from "@quintal/server";
import { defineMiddleware } from "hono/handler";
import { CloudError } from "../errors.ts";
import type { ComputerService } from "../features/computers/store.ts";
import type { LinkService } from "../features/links/store.ts";
import type { PhoneService } from "../features/notifications/store.ts";
import type { ReviewService } from "../features/reviews/store.ts";
import type { SettingsService } from "../features/settings/store.ts";
import type { ServerKeys } from "../keys.ts";
import { hashOf } from "../secrets.ts";

export interface CloudDependencies extends AccountAppDependencies {
  computers: ComputerService;
  links: LinkService;
  reviews: ReviewService;
  settings: SettingsService;
  phones: PhoneService;
  push: PushSender;
  reporting: ServerErrorReporting;
  waitUntil: (work: Promise<unknown>) => void;
  keys: ServerKeys;
  askComputer: typeof fetch;
  allowChange: (accountId: string) => Promise<boolean>;
  origin: string;
  now: () => string;
}

export interface CloudEnv {
  Bindings: CloudDependencies;
}

export interface PersonEnv extends CloudEnv {
  Variables: { accountId: string; sessionId: string };
}

interface ComputerEnv extends CloudEnv {
  Variables: { secretHash: string };
}

export const requirePerson = defineMiddleware<PersonEnv>(async (context, next) => {
  const { auth, allowChange, origin } = context.env;
  const changes = context.req.method !== "GET";
  const byCookie = context.req.header("authorization") === undefined;
  const person = await auth.signedIn(context.req.raw);
  if (!person || (changes && byCookie && context.req.header("origin") !== origin)) {
    throw new CloudError("not_signed_in");
  }
  if (changes && !(await allowChange(person.accountId))) throw new CloudError("too_many_changes");
  context.set("accountId", person.accountId);
  context.set("sessionId", person.sessionId);
  await next();
});

const requireSecret = defineMiddleware<ComputerEnv>(async (context, next) => {
  const given = context.req.header("authorization") ?? "";
  const secret = /^Bearer ([\w-]{43})$/.exec(given)?.[1];
  if (!secret) throw new CloudError("not_linked");
  context.set("secretHash", await hashOf(secret));
  await next();
});

export const openRoutes = () => validatedRoutes<CloudEnv, CloudErrorCode>();
export const personRoutes = () =>
  guardedRoutes(validatedRoutes<PersonEnv, CloudErrorCode>(), [requirePerson]);
export const computerRoutes = () =>
  guardedRoutes(validatedRoutes<ComputerEnv, CloudErrorCode>(), [requireSecret]);

export const errors = errorAnswers(cloudErrorSchema, {
  400: "The input is invalid",
  401: "Not signed in, or not from this site, or the computer isn't linked any more",
  403: "This account can't link computers",
  404: "It doesn't exist, belongs to another account, was used or expired",
  409: "The account has as many computers or files as it can",
  413: "The file is too big to keep",
  429: "Too many changes; wait a moment",
  503: "The computer is off, or Cloudflare didn't make, find or remove the tunnel; try again",
});
