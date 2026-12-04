import { useEffect } from "react";

export function useReportOnce<Value>(value: Value, report: (value: Value) => void) {
  useEffect(() => report(value), [value]);
}
