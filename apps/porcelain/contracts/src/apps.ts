export const appSchemes = { production: "porcelain", preview: "porcelain-preview" } as const;

export const appIds = {
  production: "com.fabiofiorita.porcelain",
  preview: "com.fabiofiorita.porcelain.preview",
} as const;

export const appleAppIds = {
  production: `9QH8M89WF9.${appIds.production}`,
  preview: `9QH8M89WF9.${appIds.preview}`,
} as const;

export const accountServers = {
  production: "https://porcelain.fabiofiorita.com",
  preview: "https://preview.porcelain.fabiofiorita.com",
} as const;

export const appWebPaths = ["/app/topics/?*"] as const;
