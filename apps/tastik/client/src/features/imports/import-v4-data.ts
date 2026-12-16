import { v4ActiveListsKey } from "./active-lists.ts";
import type { V4ImportPayload } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshLists } from "../lists/keys.ts";
import { v4ImportKey } from "./v4-import-receipt.ts";

export function importV4DataMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: V4ImportPayload) => client.importV4Data(input),
    onSuccess: async (_result, _input, _context, { client: queryClient }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: v4ImportKey }),
        queryClient.invalidateQueries({ queryKey: v4ActiveListsKey }),
        refreshLists(queryClient),
      ]);
    },
  });
}

export function useImportV4Data() {
  return useMutation(importV4DataMutationOptions(useTastikClient()));
}
