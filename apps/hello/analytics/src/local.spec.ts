import { createLocalAnalytics } from "@hello/analytics/local";
import { testAnalytics } from "@hello/analytics/testing";

testAnalytics(createLocalAnalytics);
