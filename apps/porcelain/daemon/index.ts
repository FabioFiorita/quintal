import type { createDaemonApp } from "./src/app.ts";

export type PorcelainDaemon = ReturnType<typeof createDaemonApp>;
