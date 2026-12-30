import { CloudError } from "../../../errors.ts";
import type { ComputerService } from "../../computers/store.ts";
import type { Owner } from "../store.ts";

export async function ownerWith(computers: ComputerService, secretHash: string): Promise<Owner> {
  const { computer } = await computers.withSecret(secretHash);
  const { accountId, machineId } = computer;
  if (machineId === null) throw new CloudError("not_linked");
  return { accountId, machineId };
}
