interface Checked {
  readonly success: boolean;
  readonly error?: {
    readonly issues: readonly { message: string; path: readonly PropertyKey[] }[];
  };
}

export function fieldErrors(result: Checked) {
  if (result.success || result.error === undefined) return undefined;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[String(issue.path[0])] ??= issue.message;
  return { fields };
}

export function hasError(meta: { readonly errors: readonly unknown[] } | undefined) {
  return (meta?.errors.length ?? 0) > 0;
}
