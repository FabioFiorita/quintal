export function fileHeaders(type: string, size: number) {
  return {
    "content-type": type,
    "content-length": String(size),
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox; default-src 'none'",
    "cache-control": "private, max-age=31536000, immutable",
  };
}
