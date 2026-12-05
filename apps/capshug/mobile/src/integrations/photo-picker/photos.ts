import type { DraftMedicines } from "@capshug/contracts";

export type Photo = Extract<DraftMedicines, { photo: unknown }>["photo"];

export const photoSources = ["camera", "library"] as const;
export type PhotoSource = (typeof photoSources)[number];

export type PickedPhoto =
  | { readonly photo: Photo }
  | { readonly canceled: true }
  | { readonly denied: true }
  | { readonly unusable: true };

export interface PhotoPicker {
  pick(source: PhotoSource): Promise<PickedPhoto>;
}
