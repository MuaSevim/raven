import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsString, MaxLength } from 'class-validator';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard';
import { UploadsService } from './uploads.service';
import type { UploadKind } from './uploads.service';

class UploadImageDto {
  @IsIn(['avatar', 'shipment', 'passport'])
  kind: UploadKind;

  /** Base64 image data, with or without a data: prefix. */
  @IsString()
  @MaxLength(6_000_000)
  data: string;
}

@Controller('uploads')
@UseGuards(FirebaseAuthGuard)
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post('image')
  async image(@Req() req: any, @Body() dto: UploadImageDto) {
    const url = await this.uploads.saveImage(req.user.uid, dto.kind, dto.data);
    return { url };
  }
}
