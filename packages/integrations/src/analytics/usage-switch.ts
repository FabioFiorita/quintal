import type { ErrorReporting } from "../error-reporting/reports.ts";
import type { EventAnalytics, EventSchemas } from "./events.ts";

export function reportWhile<Schemas extends EventSchemas, Context>(
  isOn: () => boolean | Promise<boolean>,
  {
    analytics,
    reporting,
  }: { analytics: EventAnalytics<Schemas>; reporting: ErrorReporting<Context> },
): { analytics: EventAnalytics<Schemas>; reporting: ErrorReporting<Context> } {
  function ifOn(send: () => void) {
    const on = isOn();
    if (on === true) send();
    else if (on) void on.then((known) => known && send());
  }
  return {
    analytics: { record: (event, properties) => ifOn(() => analytics.record(event, properties)) },
    reporting: { report: (error, context) => ifOn(() => reporting.report(error, context)) },
  };
}
