export const phoneSchemes = ["tastik"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
