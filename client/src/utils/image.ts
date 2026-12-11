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

/** Small in-memory copy for on-screen previews. Needs no file access, so it renders on every device. */
export async function toPreviewDataUri(uri: string, width = 700): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!result.base64) throw new Error('Could not read image');
  return `data:image/jpeg;base64,${result.base64}`;
}
