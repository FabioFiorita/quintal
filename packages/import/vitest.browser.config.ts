import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

const config = mergeConfig(shared, phoneScreenTests({ babel }));
config.test = { ...config.test, include: ["src/mobile/**/*.spec.tsx"] };

export default config;
