import { passedOnSchema } from "@porcelain/contracts";
import { CloudError } from "../../errors.ts";
import type { CloudDependencies } from "../../http/routes.ts";

export interface AskedComputer {
  id: string;
  host: string;
}

export async function askComputer(
  { keys, now, askComputer: ask }: Pick<CloudDependencies, "keys" | "now" | "askComputer">,
  computer: AskedComputer,
  path: string,
  {
    headers,
    ...init
  }: { method?: string; headers?: Record<string, string> } & Pick<
    RequestInit,
    "body" | "signal"
  > = {},
) {
  try {
    const answered = await ask(`https://${computer.host}/api${path}`, {
      ...init,
      headers: { ...headers, authorization: `Bearer ${await keys.knock(computer, now())}` },
      redirect: "manual",
    });
    if (answered.status === 404) throw new CloudError("not_found");
    return passedOnSchema.parse(await answered.json());
  } catch (error) {
    throw error instanceof CloudError ? error : new CloudError("computer_off");
  }
}
