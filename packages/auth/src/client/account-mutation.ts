import type { UseMutationResult } from "@tanstack/react-query";

export type AccountMutation<Input, Output = unknown> = Pick<
  UseMutationResult<Output, Error, Input>,
  "mutate" | "reset" | "isPending" | "isSuccess" | "isError" | "error" | "variables"
>;
