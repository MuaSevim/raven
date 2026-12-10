import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export const SHIPMENT_SORTS = ['relevance', 'newest', 'price', 'weight', 'date'] as const;
export type ShipmentSort = (typeof SHIPMENT_SORTS)[number];

/** Query for GET /shipments. Every field is optional. */
export class ListShipmentsQueryDto {
  @IsOptional() @IsString() status?: string;

  // Route (hard filters; also what relevance ranking rewards)
  @IsOptional() @IsString() originCountry?: string;
  @IsOptional() @IsString() originCity?: string;
  @IsOptional() @IsString() destCountry?: string;
  @IsOptional() @IsString() destCity?: string;

  /** Traveler's availability window: only shipments whose window overlaps it. */
  @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @IsOptional() @Type(() => Date) @IsDate() to?: Date;

  @IsOptional() @Type(() => Number) @IsNumber() minWeight?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxWeight?: number;
  @IsOptional() @Type(() => Number) @IsNumber() minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxPrice?: number;

  @IsOptional() @IsIn(SHIPMENT_SORTS as unknown as string[]) sort?: ShipmentSort;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) take?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) skip?: number;
}
