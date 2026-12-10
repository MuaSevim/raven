import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { HoldPaymentDto } from './dto/payment.dto';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard';

@Controller('payments')
@UseGuards(FirebaseAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Hold payment for matching
   */
  @Post('hold')
  holdPayment(@Request() req, @Body() dto: HoldPaymentDto) {
    return this.paymentsService.holdPayment(req.user.uid, dto);
  }

  /**
   * Release payment to courier
   */
  @Post('release/:shipmentId')
  releasePayment(@Request() req, @Param('shipmentId') shipmentId: string) {
    return this.paymentsService.releasePayment(req.user.uid, shipmentId);
  }

  /**
   * Refund payment
   */
  @Post('refund/:shipmentId')
  refundPayment(@Request() req, @Param('shipmentId') shipmentId: string) {
    return this.paymentsService.refundPayment(req.user.uid, shipmentId);
  }

  /**
   * Get user transactions
   */
  @Get('transactions')
  getUserTransactions(@Request() req) {
    return this.paymentsService.getUserTransactions(req.user.uid);
  }
}
