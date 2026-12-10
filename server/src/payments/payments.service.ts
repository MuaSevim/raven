import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HoldPaymentDto } from './dto/payment.dto';
import { ShipmentStatus, TransactionStatus, OfferStatus, ConversationStatus } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Hold payment for a shipment match (fake payment)
   */
  async holdPayment(userId: string, dto: HoldPaymentDto) {
    // Get shipment
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: dto.shipmentId },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.senderId !== userId) {
      throw new ForbiddenException('Only the sender can hold payment');
    }

    if (shipment.status !== ShipmentStatus.OPEN) {
      throw new BadRequestException('Shipment is not open for matching');
    }

    // Check for existing transaction
    const existingTransaction = await this.prisma.transaction.findUnique({
      where: { shipmentId: dto.shipmentId },
    });

    if (existingTransaction) {
      throw new BadRequestException('Payment already exists for this shipment');
    }

    // Pilot: no card is collected. Sender and courier settle the amount directly.
    // Everything below is one atomic step; the claim on OPEN stops double matches.
    const transaction = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.shipment.updateMany({
        where: { id: dto.shipmentId, status: ShipmentStatus.OPEN },
        data: { status: ShipmentStatus.MATCHED, courierId: dto.courierId },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This shipment was just matched with someone else');
      }

      // HELD keeps the release/refund flow working
      const record = await tx.transaction.create({
        data: {
          amount: shipment.price,
          currency: shipment.currency,
          status: TransactionStatus.HELD,
          description: `Agreed price for shipment ${shipment.originCity} → ${shipment.destCity}`,
          payerId: userId,
          payeeId: dto.courierId,
          shipmentId: dto.shipmentId,
        },
      });

      await tx.shipmentOffer.updateMany({
        where: { shipmentId: dto.shipmentId, courierId: dto.courierId },
        data: { status: OfferStatus.ACCEPTED },
      });
      await tx.shipmentOffer.updateMany({
        where: { shipmentId: dto.shipmentId, courierId: { not: dto.courierId } },
        data: { status: OfferStatus.REJECTED },
      });
      await tx.conversation.updateMany({
        where: {
          shipmentId: dto.shipmentId,
          user1Id: { in: [userId, dto.courierId] },
          user2Id: { in: [userId, dto.courierId] },
        },
        data: { status: ConversationStatus.MATCHED },
      });

      return record;
    });

    return {
      success: true,
      transaction,
      message: `Match confirmed. Agree on payment of ${shipment.price} ${shipment.currency} directly with your courier.`,
    };
  }

  /**
   * Release payment to courier (when delivery confirmed)
   */
  async releasePayment(userId: string, shipmentId: string) {
    const transaction = await this.prisma.transaction.findUnique({
      where: { shipmentId },
      include: { shipment: true },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (transaction.payerId !== userId) {
      throw new ForbiddenException('Only the sender can release payment');
    }

    if (transaction.status !== TransactionStatus.HELD) {
      throw new BadRequestException('Payment is not in held status');
    }

    // Update transaction
    await this.prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: TransactionStatus.RELEASED },
    });

    // Update shipment
    await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: { status: ShipmentStatus.DELIVERED },
    });

    return {
      success: true,
      message: `$${transaction.amount} ${transaction.currency} released to courier!`,
    };
  }

  /**
   * Refund payment (cancel match)
   */
  async refundPayment(userId: string, shipmentId: string) {
    const transaction = await this.prisma.transaction.findUnique({
      where: { shipmentId },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (transaction.payerId !== userId) {
      throw new ForbiddenException('Only the sender can request refund');
    }

    if (transaction.status !== TransactionStatus.HELD) {
      throw new BadRequestException('Payment cannot be refunded');
    }

    // Update transaction
    await this.prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: TransactionStatus.REFUNDED },
    });

    // Update shipment back to open
    await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: { 
        status: ShipmentStatus.OPEN,
        courierId: null,
      },
    });

    return {
      success: true,
      message: `$${transaction.amount} ${transaction.currency} refunded successfully.`,
    };
  }

  /**
   * Get transactions for a user
   */
  async getUserTransactions(userId: string) {
    const transactions = await this.prisma.transaction.findMany({
      where: {
        OR: [{ payerId: userId }, { payeeId: userId }],
      },
      include: {
        shipment: {
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true },
            },
            courier: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
        paymentMethod: {
          select: { cardType: true, lastFour: true },
        },
        payer: {
          select: { id: true, firstName: true, lastName: true },
        },
        payee: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Add role information and format response
    return transactions.map(t => ({
      id: t.id,
      amount: t.amount,
      currency: t.currency,
      status: t.status,
      createdAt: t.createdAt,
      shipment: t.shipment ? {
        id: t.shipment.id,
        content: t.shipment.content,
        title: t.shipment.content,
        originCity: t.shipment.originCity,
        originCountry: t.shipment.originCountry,
        destCity: t.shipment.destCity,
        destCountry: t.shipment.destCountry,
        price: t.shipment.price,
        currency: t.shipment.currency,
        status: t.shipment.status,
        dateStart: t.shipment.dateStart,
        dateEnd: t.shipment.dateEnd,
        sender: t.shipment.sender,
        courier: t.shipment.courier,
        senderPhone: t.shipment.senderPhone,
      } : null,
      paymentMethod: t.paymentMethod,
      role: t.payerId === userId ? 'sender' : 'courier',
      otherUser: t.payerId === userId ? t.payee : t.payer,
    }));
  }
}
