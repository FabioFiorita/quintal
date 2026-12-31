import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import { mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(shared, phoneScreenTests("src/mobile"));
