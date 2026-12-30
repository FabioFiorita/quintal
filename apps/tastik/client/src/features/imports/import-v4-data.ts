import { changeOptions, inNoLine } from "@quintal/api/client";
import { v4ActiveListsKey } from "../lists/active-lists.ts";
import type { V4ImportPayload } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { refreshLists } from "../lists/keys.ts";
import { v4ImportKey } from "./v4-import-receipt.ts";

export function importV4DataMutationOptions(client: TastikClient) {
  return changeOptions({
    ...inNoLine,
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
