import type { ChangedFile } from "./schemas.ts";

export function reviewSet(files: readonly ChangedFile[]) {
  const code = files.filter(({ supporting }) => !supporting);
  const inReview = code.length > 0 ? code : files;
  return {
    inReview,
    isAll: inReview.length === files.length,
    left: inReview.filter(({ reviewed }) => !reviewed).length,
  };
}
