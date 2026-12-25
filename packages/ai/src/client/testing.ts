import { permissionGiven, type AiPermission } from "./choice.ts";

export const aiAllowed = permissionGiven({ enabled: true, consented: true }) as AiPermission;
