import type { AlarmCoverage } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { deviceChange } from "./keys.ts";

export interface ReportAlarmCoverageVariables {
  readonly deviceId: string;
  readonly coverage: AlarmCoverage;
}

export function reportAlarmCoverageMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deviceChange,
    mutationKey: [...deviceChange.mutationKey, "alarms"],
    mutationFn: ({ deviceId, coverage }: ReportAlarmCoverageVariables) =>
      client.reportAlarmCoverage(deviceId, coverage),
  });
}

export function useReportAlarmCoverage() {
  return useMutation(reportAlarmCoverageMutationOptions(useCapshugClient()));
}
