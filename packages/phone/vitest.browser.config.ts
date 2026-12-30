import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(shared, phoneScreenTests({ babel, folder: "src/mobile" }));
