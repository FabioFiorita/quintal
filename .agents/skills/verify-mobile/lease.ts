import { readFileSync } from "node:fs";

interface Status {
  leases: { runId: string; id: string; deviceId: string }[];
  devices: { id: string; state: string }[];
}

export function checkLease(status: Status, action: string, session: string, device?: string) {
  if (!session || !Array.isArray(status.leases)) throw new Error("Missing Simlock run or leases.");
  const owned = status.leases.filter((lease) => lease.runId === session);

  switch (action) {
    case "identify": {
      const lease = owned[0];
      if (owned.length !== 1 || !lease?.id || !lease.deviceId)
        throw new Error("Expected one Simlock lease for this run.");
      return `${lease.id} ${lease.deviceId}`;
    }
    case "active":
      return owned.length > 0;
    case "released":
      return (
        !owned.length &&
        Array.isArray(status.devices) &&
        status.devices.every((entry) => entry.id !== device || entry.state === "deleted")
      );
    default:
      throw new Error("Unknown Simlock lease check.");
  }
}

if (import.meta.main) {
  const [action, session, device] = process.argv.slice(2);
  const status = JSON.parse(readFileSync(0, "utf8")) as Status;
  const result = checkLease(status, action ?? "", session ?? "", device);
  if (typeof result === "string") console.log(result);
  else process.exitCode = result ? 0 : 1;
}
