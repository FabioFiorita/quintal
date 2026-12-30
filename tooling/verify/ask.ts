import { sandboxPath } from "@quintal/api/sandbox/address";

/** What someone typed as a value: JSON where it is, and text where it isn't, such as an email. */
function valueOf(typed: string): unknown {
  try {
    return JSON.parse(typed);
  } catch {
    return typed;
  }
}

async function askServer(url: string, command: string, args: unknown[]) {
  const response = await fetch(`${url}${sandboxPath}`, {
    method: "POST",
    body: JSON.stringify({ command, args }),
  });
  const { result, error } = (await response.json()) as { result?: unknown; error?: string };
  if (error !== undefined) throw new Error(error);
  return result ?? "done";
}

/** Commands the sample data's server of a run, such as `ask lastEmail you@example.com reset_password`. */
export function askCommand(serverOf: (run: string) => Promise<string | undefined>) {
  return {
    usage: "ask <command> [value…]",
    run: async ([asked, ...values]: string[], id: string) => {
      const url = await serverOf(id);
      if (!url || !asked) throw new Error(`Run start --run ${id} first, then name a command.`);
      return askServer(url, asked, values.map(valueOf));
    },
  };
}
