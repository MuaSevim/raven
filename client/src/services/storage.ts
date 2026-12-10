import { storage } from './firebaseConfig';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import * as ImageManipulator from 'expo-image-manipulator';

/**
 * One upload pipeline for every image in the app.
 *
 * We resize + compress with expo-image-manipulator and ask it for base64 directly.
 * `fetch(file://...).blob()` is unreliable on current React Native, so we never use Blobs.
 */
export type UploadKind = 'avatar' | 'shipment' | 'passport';

const PRESETS: Record<UploadKind, { width: number; quality: number }> = {
  avatar: { width: 400, quality: 0.6 },
  shipment: { width: 1000, quality: 0.6 },
  passport: { width: 1600, quality: 0.8 },
};

const pathFor = (kind: UploadKind, ownerId: string) => {
  const name = `${Date.now()}.jpg`;
  switch (kind) {
    case 'avatar':
      return `avatars/${ownerId}/${name}`;
    case 'shipment':
      return `shipments/${ownerId}/${name}`;
    case 'passport':
      return `verification/${ownerId}/passport/${name}`;
  }
};

export async function uploadImage(kind: UploadKind, ownerId: string, uri: string): Promise<string> {
  const { width, quality } = PRESETS[kind];
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!result.base64) throw new Error('Could not read the selected image');

  const fileRef = ref(storage, pathFor(kind, ownerId));
  await uploadString(fileRef, result.base64, 'base64', { contentType: 'image/jpeg' });
  return getDownloadURL(fileRef);
}

export const uploadAvatarImage = (userId: string, uri: string) => uploadImage('avatar', userId, uri);
export const uploadShipmentImage = (shipmentId: string, uri: string) => uploadImage('shipment', shipmentId, uri);
export const uploadVerificationDocument = (userId: string, _category: 'passport', uri: string) =>
  uploadImage('passport', userId, uri);
