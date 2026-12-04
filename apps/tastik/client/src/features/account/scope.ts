import type { AccountScope } from "@quintal/auth/client";
import { itemChange } from "../lists/keys.ts";
import { forgetStoredCopy } from "../offline/stored-copy.ts";

export const accountScope: AccountScope<"tastik"> = {
  prefix: "tastik",
  onAccountChange: (queryClient) => {
    forgetStoredCopy(queryClient);
    const mutations = queryClient.getMutationCache();
    for (const mutation of mutations.findAll({ mutationKey: itemChange.mutationKey })) {
      mutations.remove(mutation);
    }
  },
};
