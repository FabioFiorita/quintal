const contentTypes = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};

const servedFiles =
  /^\/(?:assets\/[\w-]+(?:\.[\w-]+)*\.(?:js|css|woff2|svg)|fonts\/[\w-]+\.woff2|favicon\.svg)$/;

/** @param {string} pathname */
export function rendererFile(pathname) {
  const path = servedFiles.test(pathname) ? pathname : "/index.html";
  const extension = /** @type {keyof typeof contentTypes} */ (path.slice(path.lastIndexOf(".")));
  return { file: path.slice(1), contentType: contentTypes[extension] };
}
