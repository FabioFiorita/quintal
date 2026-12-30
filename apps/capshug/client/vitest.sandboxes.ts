import { createRequire } from "node:module";
import { testSandboxes } from "@quintal/api/sandbox/vitest";

const require = createRequire(import.meta.url);

export default testSandboxes(require.resolve("@capshug/server/sandbox"));
