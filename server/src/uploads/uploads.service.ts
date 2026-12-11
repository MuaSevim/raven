import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { getFirebaseAdmin } from '../auth/firebase-admin';

export type UploadKind = 'avatar' | 'shipment' | 'passport';

const MAX_BYTES = 4 * 1024 * 1024;

@Injectable()
export class UploadsService {
  /**
   * Stores an image in the project's Firebase Storage bucket using the Admin SDK,
   * so uploads never depend on client-side Storage rules, and returns a long-lived URL.
   */
  async saveImage(ownerId: string, kind: UploadKind, base64: string): Promise<string> {
    const clean = base64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(clean, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      throw new BadRequestException('Image is empty or larger than 4 MB');
    }
    // JPEG (FF D8 FF) or PNG (89 50 4E 47) only
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50;
    if (!isJpeg && !isPng) throw new BadRequestException('Only JPEG or PNG images are allowed');

    const folder = kind === 'passport' ? `verification/${ownerId}/passport` : kind === 'avatar' ? `avatars/${ownerId}` : `shipments/${ownerId}`;
    const path = `${folder}/${randomUUID()}.${isPng ? 'png' : 'jpg'}`;

    try {
      const bucket = getFirebaseAdmin().storage().bucket(
        process.env.FIREBASE_STORAGE_BUCKET ?? `${process.env.FIREBASE_PROJECT_ID}.firebasestorage.app`,
      );
      const file = bucket.file(path);
      await file.save(buffer, { contentType: isPng ? 'image/png' : 'image/jpeg', resumable: false });
      // Identity documents stay private: return only the storage path (reviewed in the Firebase console),
      // never a download link. Avatars and package photos are shown to other users, so they get a link.
      if (kind === 'passport') return path;
      const [url] = await file.getSignedUrl({ action: 'read', expires: '2100-01-01' });
      return url;
    } catch (err: any) {
      throw new InternalServerErrorException(`Storage upload failed: ${err?.message ?? 'unknown error'}`);
    }
  }
}
