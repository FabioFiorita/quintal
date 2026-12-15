import { readFileSync } from "node:fs";

interface Status {
  leases: { runId: string; id: string; deviceId: string }[];
  devices: { id: string; state: string }[];
}

const [action, session, device] = process.argv.slice(2);
const status = JSON.parse(readFileSync(0, "utf8")) as Status;
if (!session || !Array.isArray(status.leases)) throw new Error("Missing Simlock run or leases.");
const owned = status.leases.filter((lease) => lease.runId === session);

switch (action) {
  case "identify": {
    const lease = owned[0];
    if (owned.length !== 1 || !lease?.id || !lease.deviceId)
      throw new Error("Expected one Simlock lease for this run.");
    console.log(lease.id, lease.deviceId);
    break;
  }
  case "active":
    process.exitCode = owned.length ? 0 : 1;
    break;
  case "released":
    process.exitCode =
      !owned.length &&
      Array.isArray(status.devices) &&
      status.devices.every((entry) => entry.id !== device || entry.state === "deleted")
        ? 0
        : 1;
    break;
  default:
    throw new Error("Unknown Simlock lease check.");
}
