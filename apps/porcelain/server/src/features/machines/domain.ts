import type { Machine } from "@porcelain/contracts";

export interface MachineStore {
  list(accountId: string): Promise<Machine[]>;
  save(accountId: string, machine: Machine): Promise<void>;
  remove(accountId: string, machineId: string): Promise<void>;
}
