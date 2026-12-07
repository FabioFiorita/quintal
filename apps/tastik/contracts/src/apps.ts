export const appVersion = "5.0.0";

export const phoneSchemes = ["tastik"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);

export const appleAppIds = ["9QH8M89WF9.com.fabiofiorita.Tastik"] as const;

export const webCredentialHosts = [
  "tastik.fabiofiorita.com",
  "dev.tastik.fabiofiorita.com",
] as const;
