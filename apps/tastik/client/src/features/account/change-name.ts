import { changeNameMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function changeNameMutationOptions(client: TastikClient) {
  return options(client, accountScope);
}

export function useChangeName() {
  return useMutation(changeNameMutationOptions(useTastikClient()));
}
