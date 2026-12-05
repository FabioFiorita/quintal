import type { ReportPdfQuery } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function reportPdfMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (query: ReportPdfQuery) => client.reportPdf(query),
  });
}

export function useReportPdf() {
  return useMutation(reportPdfMutationOptions(useCapshugClient()));
}
