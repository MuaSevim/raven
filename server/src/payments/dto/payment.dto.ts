import { IsString } from 'class-validator';

export class HoldPaymentDto {
  @IsString()
  shipmentId: string;

  @IsString()
  courierId: string;
}
