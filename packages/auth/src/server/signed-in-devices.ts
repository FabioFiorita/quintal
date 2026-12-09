import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint, sessionMiddleware } from "better-auth/api";
import {
  deviceIdHeader,
  signOutDeviceSchema,
  thisDeviceFirst,
  type SignedInDevice,
} from "../contracts/schemas.ts";

export interface SignedOutDevices {
  accountId: string;
  signedOut: string[];
  someWithoutDevice: boolean;
  stillSignedIn: string[];
}

export type OnDevicesSignedOut = (devices: SignedOutDevices) => Promise<void>;

interface StoredSession {
  id: string;
  token: string;
  userAgent?: string | null;
  updatedAt: Date;
  expiresAt: Date;
  deviceId?: unknown;
}

const deviceIdPattern = /^[\w-]{1,100}$/;

export function deviceIdFrom(headers: Headers | undefined) {
  const id = headers?.get(deviceIdHeader) ?? "";
  return deviceIdPattern.test(id) ? id : null;
}

const deviceOf = (session: StoredSession) =>
  typeof session.deviceId === "string" && session.deviceId !== "" ? session.deviceId : null;

export function signedInDevices(onDevicesSignedOut?: OnDevicesSignedOut): BetterAuthPlugin {
  async function signOut(
    ctx: {
      context: {
        internalAdapter: {
          listSessions(userId: string): Promise<StoredSession[]>;
          deleteSession(token: string): Promise<void>;
        };
      };
      headers?: Headers;
    },
    current: { session: StoredSession; user: { id: string } },
    leaving: (session: StoredSession) => boolean,
  ) {
    const { internalAdapter } = ctx.context;
    const sessions = await internalAdapter.listSessions(current.user.id);
    const others = sessions.filter(({ id }) => id !== current.session.id);
    const signedOut = others.filter(leaving);
    if (signedOut.length === 0) return;
    await Promise.all(signedOut.map(({ token }) => internalAdapter.deleteSession(token)));
    const staying = [current.session, ...others.filter((session) => !signedOut.includes(session))];
    const here = deviceOf(current.session) ?? deviceIdFrom(ctx.headers);
    await onDevicesSignedOut?.({
      accountId: current.user.id,
      signedOut: signedOut.map(deviceOf).filter((id) => id !== null),
      someWithoutDevice: signedOut.some((session) => deviceOf(session) === null),
      stillSignedIn: [
        ...new Set(
          [here, ...staying.map(deviceOf)].filter((id): id is string => id !== null),
        ),
      ],
    });
  }

  return {
    id: "signed-in-devices",
    endpoints: {
      signedInDevices: createAuthEndpoint(
        "/signed-in-devices",
        { method: "GET", use: [sessionMiddleware] },
        async (ctx) => {
          const current = ctx.context.session;
          const sessions: StoredSession[] = await ctx.context.internalAdapter.listSessions(
            current.user.id,
          );
          const devices: SignedInDevice[] = sessions.map((session) => ({
            id: session.id,
            userAgent: session.userAgent ?? "",
            lastActiveAt: session.updatedAt.toISOString(),
            thisDevice: session.id === current.session.id,
          }));
          return ctx.json(thisDeviceFirst(devices));
        },
      ),
      signOutDevice: createAuthEndpoint(
        "/sign-out-device",
        { method: "POST", body: signOutDeviceSchema, use: [sessionMiddleware] },
        async (ctx) => {
          await signOut(ctx, ctx.context.session, (session) => session.id === ctx.body.id);
          return ctx.json({ status: true });
        },
      ),
      signOutOtherDevices: createAuthEndpoint(
        "/sign-out-other-devices",
        { method: "POST", use: [sessionMiddleware] },
        async (ctx) => {
          await signOut(ctx, ctx.context.session, () => true);
          return ctx.json({ status: true });
        },
      ),
    },
  };
}
