import { accountRecoveryPaths } from "@quintal/auth/contracts";

export const phoneSchemes = ["capshug"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);

export const appLink = `${phoneSchemes[0]}://`;

export const appleAppIds = ["9QH8M89WF9.com.fabiofiorita.meuMedicamento"] as const;

export const webCredentialHosts = [
  "capshug.fabiofiorita.com",
  "dev.capshug.fabiofiorita.com",
] as const;

export const capshugRecoveryPaths = [...accountRecoveryPaths, "/api/devices/*"] as const;
