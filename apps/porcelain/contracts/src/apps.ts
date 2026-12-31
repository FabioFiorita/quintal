export const phoneSchemes = ["porcelain", "porcelain-v2"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
