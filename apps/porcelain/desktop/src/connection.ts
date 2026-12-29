import type { ConnectAnswer, DesktopConnection, MachineChoice } from "@porcelain/contracts";
import { machineAddress } from "@porcelain/contracts/rules";
import { z } from "zod";

export const machineSchema = z.object({
  address: z.string().refine((address) => machineAddress(address) === address),
  token: z.string().regex(/^[\w-]{1,512}$/),
});
export type Machine = z.infer<typeof machineSchema>;

export async function asksFor({ address, token }: Machine): Promise<ConnectAnswer> {
  try {
    const { status } = await fetch(`${address}/api/projects`, {
      headers: { authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (status === 401) return "refused";
    return status === 200 ? "connected" : "unreachable";
  } catch {
    return "unreachable";
  }
}

function machineIn(text: string | null) {
  try {
    return machineSchema.safeParse(JSON.parse(text ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

export function machineConnection({
  sealed,
  using: kept,
  keep,
  local,
}: {
  sealed: { read(): Promise<string | null>; write(text: string | null): Promise<void> };
  using: MachineChoice | null;
  keep: (using: MachineChoice | null) => void;
  local: () => Promise<Machine | null>;
}) {
  let known: Promise<Machine | null> | undefined;
  let using = kept;

  const remote = () => (known ??= sealed.read().then(machineIn));
  const target = async () => (using === "local" ? local() : using === "remote" ? remote() : null);

  function choose(next: MachineChoice | null) {
    using = next;
    keep(next);
  }

  function remember(machine: Machine | null) {
    known = Promise.resolve(machine);
    void sealed.write(machine && JSON.stringify(machine)).catch(() => {});
  }

  return {
    target,
    async read(): Promise<DesktopConnection> {
      const machine = await target();
      return {
        using: machine || using === "account" ? using : null,
        address: machine?.address ?? null,
        remote: (await remote())?.address ?? null,
      };
    },
    async connect(machine: Machine) {
      const answer = await asksFor(machine);
      if (answer !== "connected") return answer;
      remember(machine);
      choose("remote");
      return answer;
    },
    use: choose,
    usesAccount: () => using === "account",
    async leaveLocal() {
      if (using === "local") choose((await remote()) && "remote");
    },
    disconnect() {
      if (using === "remote") remember(null);
      choose(null);
    },
  };
}
