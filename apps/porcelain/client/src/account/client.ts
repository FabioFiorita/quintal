import {
  cloudErrorSchema,
  computersSchema,
  linkRequestSchema,
  openedComputerSchema,
} from "@porcelain/contracts";
import type { PorcelainApp } from "@porcelain/server";
import { productErrors, responseReader } from "@quintal/api/client";
import {
  httpAccount,
  type AccountClient,
  type AccountFailureCode,
  type AccountFetchOptions,
} from "@quintal/auth/client";
import { hc } from "hono/client";
import type { z } from "zod";

type CloudRefusal = z.infer<typeof cloudErrorSchema>;

const { ApiError, ContractError, refusedWith } = productErrors<
  CloudRefusal | { error: AccountFailureCode }
>("Porcelain");

export { refusedWith };

const { read, empty } = responseReader({
  errorSchema: cloudErrorSchema,
  refused: (status, body) => new ApiError(status, body),
  malformed: (status, cause) => new ContractError(status, cause),
});

export type PorcelainAccountClient = ReturnType<typeof createAccountClient>;

export function createAccountClient(
  address: string,
  {
    fetch: send = (input, init) => fetch(input, init),
    ...kept
  }: Pick<AccountFetchOptions, "fetch" | "session"> = {},
) {
  const { api } = hc<PorcelainApp>(address, { fetch: send });
  const computer = api.computers[":computerId"];
  const link = api.links[":code"];
  const account: AccountClient = httpAccount({
    baseUrl: address,
    fetch: send,
    ...kept,
    product: {
      name: "Porcelain",
      failures: {
        refused: (status, body) => new ApiError(status, body),
        malformed: (status, cause) => new ContractError(status, cause),
      },
      resetPasswordPath: "/reset-password",
      afterVerificationPath: "/",
    },
  });
  return {
    ...account,
    computers: async () => (await read(await api.computers.$get(), computersSchema)).computers,
    openComputer: async (computerId: string) => {
      const opened = await computer.visits.$post({ param: { computerId } });
      return (await read(opened, openedComputerSchema)).address;
    },
    removeComputer: async (computerId: string) =>
      empty(await computer.$delete({ param: { computerId } })),
    linkRequest: async (code: string) =>
      read(await link.$get({ param: { code } }), linkRequestSchema),
    approveLink: async (code: string) => empty(await link.approve.$post({ param: { code } })),
  };
}
