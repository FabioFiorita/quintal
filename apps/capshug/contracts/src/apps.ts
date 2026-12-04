export const phoneSchemes = ["capshug-dev", "capshug-preview"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
