import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import type { SignedInDevice } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import {
  signedInDevicesKey,
  signOutDeviceMutationOptions,
  signOutOtherDevicesMutationOptions,
} from "./signed-in-devices.ts";

const scope = { prefix: "example" };
const device = (id: string, thisDevice = false): SignedInDevice => ({
  id,
  userAgent: id,
  lastActiveAt: "2026-12-19T10:00:00.000Z",
  thisDevice,
});
const devices = [device("phone", true), device("laptop"), device("tablet")];

function setUp() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(signedInDevicesKey("example"), devices);
  const reply = Promise.withResolvers<void>();
  const account = {
    signOutDevice: () => reply.promise,
    signOutOtherDevices: () => reply.promise,
  } as unknown as AccountClient;
  const send = <Data, Variables, Context>(
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) => queryClient.getMutationCache().build(queryClient, options).execute(variables);
  const shown = () =>
    queryClient.getQueryData<SignedInDevice[]>(signedInDevicesKey("example"))!.map(({ id }) => id);
  return { account, reply, send, shown };
}

type SetUp = ReturnType<typeof setUp>;

test.each([
  {
    name: "one device",
    left: ["phone", "tablet"],
    run: ({ account, send }: SetUp) =>
      send(signOutDeviceMutationOptions(account, scope), { id: "laptop" }),
  },
  {
    name: "every other device",
    left: ["phone"],
    run: ({ account, send }: SetUp) =>
      send(signOutOtherDevicesMutationOptions(account, scope), undefined),
  },
])(
  "signing out $name shows before the server answers and goes back when refused",
  async ({ left, run }) => {
    const accepted = setUp();
    const signingOut = run(accepted);
    await vi.waitFor(() => expect(accepted.shown()).toEqual(left));
    accepted.reply.resolve();
    await signingOut;
    expect(accepted.shown()).toEqual(left);

    const refused = setUp();
    const failing = run(refused);
    await vi.waitFor(() => expect(refused.shown()).toEqual(left));
    refused.reply.reject(new Error("The connection dropped."));
    await expect(failing).rejects.toThrow("The connection dropped.");
    expect(refused.shown()).toEqual(["phone", "laptop", "tablet"]);
  },
);
