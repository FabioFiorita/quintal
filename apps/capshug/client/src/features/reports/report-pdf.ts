import type { ReportPdfQuery } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";

function reportPdfMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (query: ReportPdfQuery) => client.reportPdf(query),
  });
}

export const useReportPdf = capshug.change(reportPdfMutationOptions);
