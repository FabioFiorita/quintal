import { createRoute } from "@hono/zod-openapi";
import { daemonHealthSchema, machineStatusSchema, protocolVersion } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { answer, daemonRoutes, errors } from "../../routes.ts";
import { machineStatus } from "./status.ts";

const health = createRoute({
  method: "get",
  path: "/health",
  description: "Answers without a token, so an app can tell a wrong address from a wrong token.",
  responses: answer("The daemon is running", daemonHealthSchema),
});

const machine = createRoute({
  method: "get",
  path: "/machine",
  responses: {
    ...answer("This machine and the agents signed in on it", machineStatusSchema),
    ...errors(401),
  },
});

export const healthRoutes = daemonRoutes().openapi(health, (context) =>
  context.json({ status: "ok" as const, protocolVersion, version: appVersion.version }, 200),
);

export const machineRoutes = daemonRoutes().openapi(machine, async (context) =>
  context.json(await machineStatus(context.env), 200),
);
