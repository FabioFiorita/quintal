import { testSandboxes } from "@quintal/sandbox/vitest";

export default testSandboxes(() => import("@capshug/server/sandbox"));
