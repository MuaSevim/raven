import * as ImageManipulator from 'expo-image-manipulator';

/**
 * Turns whatever the picker or camera returned (content:// URIs, HEIC, huge originals)
 * into a small local JPEG that always renders in <Image> and uploads reliably.
 */
export async function toLocalJpeg(uri: string, width = 1000): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress: 0.8,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
}
