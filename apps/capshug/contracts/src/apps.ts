export const appSchemes = { production: "capshug", development: "capshug-dev" } as const;

export const appleAppIds = {
  production: "9QH8M89WF9.com.fabiofiorita.meuMedicamento",
  development: "9QH8M89WF9.com.fabiofiorita.capshug.preview",
} as const;

export const webCredentialHosts = [
  "capshug.fabiofiorita.com",
  "dev.capshug.fabiofiorita.com",
] as const;

export const openToOldVersions = ["/api/devices/*"] as const;
