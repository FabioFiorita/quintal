import { createLocalAnalytics } from "./local.ts";
import { testAnalytics } from "./testing.ts";

testAnalytics(createLocalAnalytics);
