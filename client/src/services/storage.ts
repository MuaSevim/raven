import * as ImageManipulator from 'expo-image-manipulator';
import { api } from '../utils/api';

/**
 * One upload pipeline for every image in the app.
 *
 * The image is resized + compressed on the device, then sent to our own API,
 * which stores it with the Firebase Admin SDK. This avoids client-side Storage
 * rules and the Blob/fetch(file://) problems on React Native.
 */
export type UploadKind = 'avatar' | 'shipment' | 'passport';

const PRESETS: Record<UploadKind, { width: number; quality: number }> = {
  avatar: { width: 400, quality: 0.6 },
  shipment: { width: 1000, quality: 0.6 },
  passport: { width: 1600, quality: 0.75 },
};

export async function uploadImage(kind: UploadKind, uri: string): Promise<string> {
  const { width, quality } = PRESETS[kind];
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!result.base64) throw new Error('Could not read the selected image');

  const { url } = await api.uploads.image(kind, result.base64);
  return url;
}

// Kept as named helpers so call sites read clearly. The server derives the owner from the auth token.
export const uploadAvatarImage = (_userId: string, uri: string) => uploadImage('avatar', uri);
export const uploadShipmentImage = (_shipmentId: string, uri: string) => uploadImage('shipment', uri);
export const uploadVerificationDocument = (_userId: string, _category: 'passport', uri: string) =>
  uploadImage('passport', uri);
