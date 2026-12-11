import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { CreateOfferDto } from './dto/create-offer.dto';
import { ListShipmentsQueryDto } from './dto/list-shipments.query.dto';
import { rankShipments, Trip } from './matching';
import { MessageCategory, ShipmentStatus, TransactionStatus, OfferStatus, ConversationStatus, Prisma } from '@prisma/client';

@Injectable()
export class ShipmentsService {
  /** Upper bound on rows ranked in memory per request. */
  private static readonly MAX_CANDIDATES = 300;

  constructor(private prisma: PrismaService, private mail: MailService) { }

  private normalizeShipmentStatus(status: string): ShipmentStatus {
    const normalized = status?.toUpperCase();
    if (!normalized || !(normalized in ShipmentStatus)) {
      throw new ForbiddenException(`Invalid shipment status: ${status}`);
    }

    return normalized as ShipmentStatus;
  }

  private normalizeShipmentStatusFilter(status?: string): ShipmentStatus | undefined {
    if (!status) {
      return undefined;
    }
    return this.normalizeShipmentStatus(status);
  }

  private resolveImageUrl(imageUrl?: string): string | null {
    if (!imageUrl) {
      return null;
    }

    if (imageUrl.startsWith('data:') || imageUrl.startsWith('file://')) {
      return null;
    }

    return imageUrl;
  }

  async create(senderId: string, senderEmail: string, createShipmentDto: CreateShipmentDto) {
    // Split the full name into firstName and lastName
    const fullName = createShipmentDto.senderFullName || '';
    const nameParts = fullName.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    // Ensure user exists in database (upsert if not)
    const existingUser = await this.prisma.user.findUnique({ where: { id: senderId } });

    if (!existingUser) {
      throw new NotFoundException('Sender not found');
    }

    if (existingUser.verificationStatus !== 'verified') {
      throw new ForbiddenException('Please verify your account before creating a shipment.');
    } else if (firstName || lastName) {
      // Update name if provided and user doesn't have one
      await this.prisma.user.update({
        where: { id: senderId },
        data: {
          ...(firstName && !existingUser.firstName ? { firstName } : {}),
          ...(lastName && !existingUser.lastName ? { lastName } : {}),
        },
      });
    }

    // One-active-delivery rule: user can only have one active shipment at a time
    const activeShipment = await this.prisma.shipment.findFirst({
      where: {
        senderId,
        status: { in: [ShipmentStatus.OPEN, ShipmentStatus.MATCHED, ShipmentStatus.HANDED_OVER, ShipmentStatus.ON_WAY] },
      },
    });

    if (activeShipment) {
      throw new ForbiddenException(
        'You already have an active delivery. Please complete or cancel it before creating a new one.'
      );
    }

    const {
      dateStart,
      dateEnd,
      paymentMethod: _paymentMethod,
      imageUrl,
      ...shipmentData
    } = createShipmentDto;

    return this.prisma.shipment.create({
      data: {
        ...shipmentData,
        imageUrl: this.resolveImageUrl(imageUrl),
        dateStart: new Date(dateStart),
        dateEnd: new Date(dateEnd),
        senderId,
      },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
                verificationStatus: true,
          },
        },
      },
    });
  }

  /**
   * Browse open shipments. The database applies the hard filters (status, not
   * expired, route, overlapping dates, ranges) over the newest MAX_CANDIDATES;
   * ordering is then done in memory: relevance ranking by default
   * (see matching.ts), or an explicit sort.
   */
  async findAll(q: ListShipmentsQueryDto = {}) {
    const now = new Date();
    const where: Prisma.ShipmentWhereInput = {
      status: this.normalizeShipmentStatusFilter(q.status) ?? ShipmentStatus.OPEN,
      dateEnd: { gte: q.from && q.from > now ? q.from : now },
    };
    const AND: Prisma.ShipmentWhereInput[] = [];
    const place = (field: 'originCountry' | 'originCity' | 'destCountry' | 'destCity') => {
      const v = q[field]?.trim();
      if (v) AND.push({ [field]: { contains: v, mode: 'insensitive' } });
    };
    place('originCountry'); place('originCity'); place('destCountry'); place('destCity');
    if (q.to) AND.push({ dateStart: { lte: q.to } });
    if (q.minWeight !== undefined || q.maxWeight !== undefined) {
      AND.push({ weight: { gte: q.minWeight, lte: q.maxWeight } });
    }
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      AND.push({ price: { gte: q.minPrice, lte: q.maxPrice } });
    }
    if (AND.length) where.AND = AND;

    const candidates = await this.prisma.shipment.findMany({
      where,
      take: ShipmentsService.MAX_CANDIDATES,
      orderBy: { createdAt: 'desc' },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
        },
        _count: { select: { offers: true } },
      },
    });

    const trip: Trip = {
      originCountry: q.originCountry, originCity: q.originCity,
      destCountry: q.destCountry, destCity: q.destCity,
      from: q.from, to: q.to,
    };
    const sort = q.sort ?? 'relevance';
    let ordered: any[];
    switch (sort) {
      case 'price':  ordered = [...candidates].sort((a, b) => b.price - a.price); break;
      case 'weight': ordered = [...candidates].sort((a, b) => b.weight - a.weight); break;
      case 'date':   ordered = [...candidates].sort((a, b) => a.dateStart.getTime() - b.dateStart.getTime()); break;
      case 'newest': ordered = candidates; break;
      default:       ordered = rankShipments(candidates, trip, now);
    }

    const skip = q.skip ?? 0;
    return ordered.slice(skip, skip + (q.take ?? 50));
  }

  async findOne(id: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
            verificationStatus: true,
            joinedAt: true,
            country: true,
            city: true,
          },
        },
        courier: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
                verificationStatus: true,
          },
        },
        offers: {
          include: {
            courier: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatar: true,
                    verificationStatus: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    return shipment;
  }

  async findByUser(userId: string, role: 'sender' | 'courier', take = 50, skip = 0) {
    const where = role === 'sender'
      ? { senderId: userId }
      : { courierId: userId };

    return this.prisma.shipment.findMany({
      where,
      take,
      skip,
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
                verificationStatus: true,
          },
        },
        courier: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
                verificationStatus: true,
          },
        },
        _count: {
          select: { offers: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get all offers made by a user
   */
  async findOffersByUser(userId: string, take = 50, skip = 0) {
    return this.prisma.shipmentOffer.findMany({
      where: { courierId: userId },
      take,
      skip,
      include: {
        shipment: {
          select: {
            id: true,
            originCity: true,
            destCity: true,
            price: true,
            currency: true,
            status: true,
            content: true,
            senderId: true,
            sender: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatar: true,
                    verificationStatus: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * The only manual status change is cancelling. Handover and delivery have their own
   * two-sided confirmation endpoints, so a courier cannot mark a package delivered alone.
   */
  async updateStatus(id: string, userId: string, status: string) {
    const nextStatus = this.normalizeShipmentStatus(status);
    if (nextStatus !== ShipmentStatus.CANCELLED) {
      throw new BadRequestException('Use the handover and delivery confirmations to move a delivery forward.');
    }

    const shipment = await this.prisma.shipment.findUnique({ where: { id } });
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }
    if (shipment.senderId !== userId) {
      throw new ForbiddenException('Only the sender can cancel this shipment');
    }
    if (shipment.status !== ShipmentStatus.OPEN && shipment.status !== ShipmentStatus.MATCHED) {
      throw new BadRequestException('This delivery can no longer be cancelled.');
    }

    const [updated] = await this.prisma.$transaction([
      this.prisma.shipment.update({ where: { id }, data: { status: ShipmentStatus.CANCELLED } }),
      this.prisma.shipmentOffer.updateMany({ where: { shipmentId: id, status: 'PENDING' }, data: { status: 'REJECTED' } }),
    ]);
    return updated;
  }

  // Offers
  async createOffer(shipmentId: string, courierId: string, createOfferDto: CreateOfferDto) {
    const courier = await this.prisma.user.findUnique({
      where: { id: courierId },
      select: { verificationStatus: true },
    });

    if (!courier) {
      throw new NotFoundException('Courier not found');
    }

    if (courier.verificationStatus !== 'verified') {
      throw new ForbiddenException('Please verify your account before making an offer.');
    }

    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.status !== ShipmentStatus.OPEN) {
      throw new ForbiddenException('Cannot make offer on a shipment that is not open');
    }

    if (shipment.senderId === courierId) {
      throw new ForbiddenException('Cannot make offer on your own shipment');
    }

    // Offer, conversation and first message succeed or fail together
    const created = await this.prisma.$transaction(async (tx) => {
      // Check if courier already made an offer
      const existingOffer = await tx.shipmentOffer.findFirst({
        where: { shipmentId, courierId },
      });

      if (existingOffer) {
        throw new ForbiddenException('You have already made an offer on this shipment');
      }

      // Create the offer
      const offer = await tx.shipmentOffer.create({
        data: {
          ...createOfferDto,
          shipmentId,
          courierId,
        },
        include: {
          courier: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              verificationStatus: true,
            },
          },
        },
      });

      // Get or create conversation — sender is ALWAYS user1, courier is ALWAYS user2
      const user1Id = shipment.senderId; // sender
      const user2Id = courierId;         // courier
      let conversation = await tx.conversation.findFirst({
        where: {
          shipmentId,
          OR: [
            { user1Id, user2Id },
            { user1Id: user2Id, user2Id: user1Id },
          ],
        },
      });

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            user1Id,
            user2Id,
            shipmentId,
          },
        });
      }

      // Create the offer message in the conversation
      await tx.message.create({
        data: {
          content: createOfferDto.message,
          type: MessageCategory.OFFER,
          conversationId: conversation.id,
          senderId: courierId,
        },
      });

      // Update conversation with last message
      await tx.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessage: createOfferDto.message,
          lastMessageAt: new Date(),
        },
      });

      // conversationId lets the app open the chat without another round trip
      return { ...offer, conversationId: conversation.id };
    });

    // Tell the sender (best effort, never blocks the offer)
    void this.prisma.user
      .findUnique({ where: { id: shipment.senderId }, select: { email: true } })
      .then((sender) =>
        this.mail.offerReceived(
          sender?.email,
          `${created.courier.firstName ?? ''} ${created.courier.lastName ?? ''}`.trim() || 'A traveler',
          `${shipment.originCity} → ${shipment.destCity}`,
        ),
      )
      .catch(() => undefined);

    return created;
  }

  /**
   * Accept an offer — only the shipment sender can trigger this.
   * Changes Offer → ACCEPTED, assigns courier, Shipment → MATCHED.
   */
  async acceptOffer(shipmentId: string, offerId: string, userId: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.senderId !== userId) {
      throw new ForbiddenException('Only the shipment sender can accept offers');
    }

    if (shipment.status !== ShipmentStatus.OPEN) {
      throw new ForbiddenException('Can only accept offers on OPEN shipments');
    }

    const offer = await this.prisma.shipmentOffer.findUnique({
      where: { id: offerId },
    });

    if (!offer || offer.shipmentId !== shipmentId) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new ForbiddenException('This offer has already been processed');
    }

    // One atomic step: claim the shipment (compare-and-set on OPEN so two
    // simultaneous accepts cannot both win), then settle the offers.
    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.shipment.updateMany({
        where: { id: shipmentId, status: ShipmentStatus.OPEN },
        data: { courierId: offer.courierId, status: ShipmentStatus.MATCHED },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This shipment was just matched with someone else');
      }

      await tx.shipmentOffer.update({
        where: { id: offerId },
        data: { status: OfferStatus.ACCEPTED },
      });
      await tx.shipmentOffer.updateMany({
        where: { shipmentId, id: { not: offerId }, status: OfferStatus.PENDING },
        data: { status: OfferStatus.REJECTED },
      });

      return tx.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        include: {
          sender: {
            select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
          },
          courier: {
            select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
          },
        },
      });
    });

    // Tell the courier (best effort)
    void this.prisma.user
      .findUnique({ where: { id: offer.courierId }, select: { email: true } })
      .then((courier) =>
        this.mail.offerAccepted(
          courier?.email,
          `${updated.sender.firstName ?? ''} ${updated.sender.lastName ?? ''}`.trim() || 'The sender',
          `${updated.originCity} → ${updated.destCity}`,
        ),
      )
      .catch(() => undefined);

    return {
      shipment: updated,
      offerId: offer.id,
      message: 'Offer accepted! You are now matched with this courier.',
    };
  }

  /**
   * Counter-offer — the shipment sender proposes a different price.
   * Updates the offer's counterPrice and also updates the shipment's price.
   */
  async counterOffer(shipmentId: string, offerId: string, userId: string, counterPrice: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.senderId !== userId) {
      throw new ForbiddenException('Only the shipment sender can counter-offer');
    }

    if (shipment.status !== ShipmentStatus.OPEN) {
      throw new ForbiddenException('Can only counter-offer on OPEN shipments');
    }

    const offer = await this.prisma.shipmentOffer.findUnique({
      where: { id: offerId },
    });

    if (!offer || offer.shipmentId !== shipmentId) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new ForbiddenException('This offer has already been processed');
    }

    // Update the offer with counter price
    await this.prisma.shipmentOffer.update({
      where: { id: offerId },
      data: { counterPrice },
    });

    // Also update the shipment's listed price
    await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: { price: counterPrice },
    });

    // Send a system message to the conversation
    const conversation = await this.prisma.conversation.findFirst({
      where: { shipmentId },
    });

    if (conversation) {
      const currency = shipment.currency || 'USD';
      const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
      const message = `💰 Counter offer: ${symbol}${counterPrice}`;

      await this.prisma.message.create({
        data: {
          content: message,
          type: MessageCategory.SYSTEM,
          conversationId: conversation.id,
          senderId: userId,
        },
      });

      await this.prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessage: message,
          lastMessageAt: new Date(),
        },
      });
    }

    return {
      counterPrice,
      message: `Counter offer of ${counterPrice} has been sent.`,
    };
  }

  async getUserOfferOnShipment(shipmentId: string, userId: string) {
    const offer = await this.prisma.shipmentOffer.findFirst({
      where: {
        shipmentId,
        courierId: userId,
      },
      include: {
        shipment: {
          select: {
            senderId: true,
          },
        },
      },
    });

    if (!offer) return null;

    // Get or create conversation for this offer
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        shipmentId,
        OR: [
          { user1Id: userId },
          { user2Id: userId },
        ],
      },
    });

    return {
      id: offer.id,
      status: offer.status,
      conversationId: conversation?.id,
    };
  }

  /**
   * Confirm handover - called by either sender or courier
   * When both confirm, status changes to HANDED_OVER, then auto-advances to ON_WAY
   */
  async confirmHandover(shipmentId: string, userId: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        status: true,
        senderId: true,
        courierId: true,
        senderConfirmedHandover: true,
        courierConfirmedHandover: true,
      },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    // Verify user is either sender or courier
    const isSender = shipment.senderId === userId;
    const isCourier = shipment.courierId === userId;

    if (!isSender && !isCourier) {
      throw new ForbiddenException('You are not authorized to confirm this shipment');
    }

    if (!shipment.courierId) {
      throw new ForbiddenException('Cannot confirm handover - no courier assigned');
    }

    if (shipment.status !== ShipmentStatus.MATCHED && shipment.status !== ShipmentStatus.HANDED_OVER) {
      throw new ForbiddenException(`Cannot confirm handover in status: ${shipment.status}`);
    }

    // Update the appropriate confirmation field
    const updateData: Prisma.ShipmentUpdateInput = {};
    if (isSender) {
      updateData.senderConfirmedHandover = true;
    }
    if (isCourier) {
      updateData.courierConfirmedHandover = true;
    }

    // Check if both will be confirmed after this update
    const senderConfirmed = isSender ? true : shipment.senderConfirmedHandover;
    const courierConfirmed = isCourier ? true : shipment.courierConfirmedHandover;

    if (senderConfirmed && courierConfirmed) {
      // Both confirmed - update status to HANDED_OVER then ON_WAY
      updateData.status = ShipmentStatus.ON_WAY;
      updateData.handoverConfirmedAt = new Date();
    }

    const updated = await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: updateData,
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
        },
        courier: {
          select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
        },
      },
    });

    return {
      shipment: updated,
      confirmations: {
        senderConfirmedHandover: updated.senderConfirmedHandover,
        courierConfirmedHandover: updated.courierConfirmedHandover,
        bothConfirmed: updated.senderConfirmedHandover && updated.courierConfirmedHandover,
      },
      message: senderConfirmed && courierConfirmed
        ? 'Both parties confirmed handover. Package is now on the way!'
        : `${isSender ? 'Sender' : 'Courier'} confirmed handover. Waiting for ${isSender ? 'courier' : 'sender'} confirmation.`,
    };
  }

  /**
   * Confirm delivery - called by either sender or courier
   * When both confirm, status changes to DELIVERED and payment is released
   */
  async confirmDelivery(shipmentId: string, userId: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        status: true,
        senderId: true,
        courierId: true,
        senderConfirmedDelivery: true,
        courierConfirmedDelivery: true,
        price: true,
        currency: true,
      },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    // Verify user is either sender or courier
    const isSender = shipment.senderId === userId;
    const isCourier = shipment.courierId === userId;

    if (!isSender && !isCourier) {
      throw new ForbiddenException('You are not authorized to confirm this shipment');
    }

    if (!shipment.courierId) {
      throw new ForbiddenException('Cannot confirm delivery - no courier assigned');
    }

    if (shipment.status !== ShipmentStatus.ON_WAY) {
      throw new ForbiddenException(`Cannot confirm delivery in status: ${shipment.status}`);
    }

    // Update the appropriate confirmation field
    const updateData: Prisma.ShipmentUpdateInput = {};
    if (isSender) {
      updateData.senderConfirmedDelivery = true;
    }
    if (isCourier) {
      updateData.courierConfirmedDelivery = true;
    }

    // Check if both will be confirmed after this update
    const senderConfirmed = isSender ? true : shipment.senderConfirmedDelivery;
    const courierConfirmed = isCourier ? true : shipment.courierConfirmedDelivery;

    if (senderConfirmed && courierConfirmed) {
      // Both confirmed - update status to DELIVERED
      updateData.status = ShipmentStatus.DELIVERED;
      updateData.deliveryConfirmedAt = new Date();

      // Release payment to courier
      await this.prisma.transaction.updateMany({
        where: { shipmentId, status: TransactionStatus.HELD },
        data: {
          status: TransactionStatus.RELEASED,
          payeeId: shipment.courierId,
        },
      });
    }

    const updated = await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: updateData,
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
        },
        courier: {
          select: { id: true, firstName: true, lastName: true, avatar: true, verificationStatus: true },
        },
      },
    });

    return {
      shipment: updated,
      confirmations: {
        senderConfirmedDelivery: updated.senderConfirmedDelivery,
        courierConfirmedDelivery: updated.courierConfirmedDelivery,
        bothConfirmed: updated.senderConfirmedDelivery && updated.courierConfirmedDelivery,
      },
      message: senderConfirmed && courierConfirmed
        ? 'Both parties confirmed delivery. Payment has been released!'
        : `${isSender ? 'Sender' : 'Courier'} confirmed delivery. Waiting for ${isSender ? 'courier' : 'sender'} confirmation.`,
    };
  }
}
