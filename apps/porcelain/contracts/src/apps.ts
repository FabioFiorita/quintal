export const appSchemes = { production: "porcelain", development: "porcelain-dev" } as const;

export const appIds = {
  production: "com.fabiofiorita.porcelain",
  development: "com.fabiofiorita.porcelain.dev",
} as const;

export const accountServers = {
  production: "https://porcelain.fabiofiorita.com",
  development: "https://dev.porcelain.fabiofiorita.com",
} as const;
