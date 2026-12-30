import { changeOptions, inNoLine, refreshesNothing } from "@quintal/api/client";
import type { ReportPdfQuery } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";

function reportPdfMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (query: ReportPdfQuery) => client.reportPdf(query),
  });
}

export const useReportPdf = capshug.change(reportPdfMutationOptions);
