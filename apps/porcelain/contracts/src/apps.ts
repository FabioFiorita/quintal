export const appSchemes = { production: "porcelain", development: "porcelain-dev" } as const;

export const appIds = {
  production: "com.fabiofiorita.porcelain",
  development: "com.fabiofiorita.porcelain.dev",
} as const;

export const appleAppIds = {
  production: `9QH8M89WF9.${appIds.production}`,
  development: `9QH8M89WF9.${appIds.development}`,
} as const;

export const accountServers = {
  production: "https://porcelain.fabiofiorita.com",
  development: "https://dev.porcelain.fabiofiorita.com",
} as const;

export const appWebPaths = ["/app/topics/?*"] as const;
