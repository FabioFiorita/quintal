/**
 * @param {string | undefined} setting
 * @param {boolean} development
 */
export function readApiOrigin(setting, development) {
  const value = setting ?? (development ? "http://127.0.0.1:8787" : "");
  const origin = URL.parse(value);
  const allowed = development
    ? origin?.protocol === "http:" && origin.hostname === "127.0.0.1"
    : origin?.protocol === "https:";
  if (
    !origin ||
    !allowed ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  ) {
    const expected = development
      ? "a loopback HTTP origin (127.0.0.1)"
      : "the deployed HTTPS API origin";
    throw new Error(
      `Set HELLO_DESKTOP_API_ORIGIN to ${expected}, without a path, query, fragment, or credentials.`,
    );
  }
  return origin;
}

/**
 * @param {URL} origin
 * @param {URL} requestUrl
 */
export function upstreamUrl(origin, requestUrl) {
  const target = new URL(origin);
  target.pathname = requestUrl.pathname.slice("/api".length);
  target.search = requestUrl.search;
  return target;
}

/**
 * @param {Request} request
 * @param {URL} requestUrl
 * @param {URL} origin
 */
export async function forwardApiRequest(request, requestUrl, origin) {
  const { method } = request;
  if (method !== "GET" && method !== "POST") return new Response(null, { status: 405 });

  const contentType = request.headers.get("content-type");
  try {
    return await fetch(upstreamUrl(origin, requestUrl), {
      method,
      headers: contentType ? { "content-type": contentType } : undefined,
      body: method === "POST" ? await request.arrayBuffer() : undefined,
      redirect: "error",
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
