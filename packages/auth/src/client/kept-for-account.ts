import { keptOnDevice, type DeviceStorage, type KeptOnDevice } from "@quintal/api/client";
import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import type { z } from "zod";
import { sessionSchema } from "../contracts/schemas.ts";

export type KeepValue = <Schema extends z.ZodType>(
  key: string,
  schema: Schema,
) => KeptOnDevice<z.input<Schema>>;

function neverConfirmed(session: unknown) {
  return sessionSchema.safeParse(session).data?.account.emailVerified === false;
}

export function keptForAccount<Values>(
  storage: DeviceStorage,
  declare: (value: KeepValue) => Values,
) {
  const kept: { readonly forget: () => Promise<void> }[] = [];

  const value: KeepValue = (key, schema) => {
    type Value = z.input<typeof schema>;
    const device = keptOnDevice<Value, null>(storage, key, {
      start: null,
      read: (saved) => (schema.safeParse(saved).success ? (saved as Value) : undefined),
    });
    kept.push(device);
    return {
      ...device,
      save: (next) => {
        const checked = schema.safeParse(next);
        return checked.success ? device.save(next) : Promise.reject(checked.error);
      },
    };
  };

  function forgetOnSignOut(queryClient: QueryClient, sessionKey: QueryKey) {
    const session = hashKey(sessionKey);
    let current: unknown = queryClient.getQueryData(sessionKey) ?? null;
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "removed" || event.query.queryHash !== session) return;
      const ended = current;
      current = event.query.state.data ?? null;
      if (ended == null || current != null || neverConfirmed(ended)) return;
      for (const device of kept) void device.forget();
    });
  }

  return { ...declare(value), forgetOnSignOut };
}
