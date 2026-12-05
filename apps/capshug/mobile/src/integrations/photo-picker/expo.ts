import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
  type ImagePickerOptions,
  type ImagePickerResult,
} from "expo-image-picker";
import type { PhotoPicker, PickedPhoto } from "./photos.ts";
import { photoFromBase64 } from "./read-photo.ts";

const options: ImagePickerOptions = {
  mediaTypes: ["images"],
  base64: true,
  quality: 0.5,
  exif: false,
};

function read(result: ImagePickerResult): PickedPhoto {
  if (result.canceled) return { canceled: true };
  return photoFromBase64(result.assets[0]?.base64);
}

export function createExpoPhotos(): PhotoPicker {
  return {
    async pick(source) {
      if (source === "library") return read(await launchImageLibraryAsync(options));
      const permission = await requestCameraPermissionsAsync();
      if (!permission.granted) return { denied: true };
      return read(await launchCameraAsync(options));
    },
  };
}
