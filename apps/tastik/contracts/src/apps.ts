export const phoneSchemes = ["tastik-dev", "tastik-preview"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
