export const appSchemes = { production: "capshug", preview: "capshug-preview" } as const;

export const appleAppIds = {
  production: "9QH8M89WF9.com.fabiofiorita.meuMedicamento",
  preview: "9QH8M89WF9.com.fabiofiorita.capshug.preview",
} as const;

export const webCredentialHosts = [
  "capshug.fabiofiorita.com",
  "preview.capshug.fabiofiorita.com",
] as const;

export const openToOldVersions = ["/api/devices/*"] as const;
