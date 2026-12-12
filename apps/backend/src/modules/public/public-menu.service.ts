import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { PublicOrderDto } from '@atlantech-pos/types';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { OrdersService } from '../orders/orders.service';

@Injectable()
export class PublicMenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async resolveTable(qrToken: string) {
    const table = await this.prisma.table.findUnique({
      where: { qrToken },
      include: { floor: { include: { branch: true } } },
    });
    if (!table) throw new NotFoundException('This QR code is not recognized');
    return table;
  }

  private async resolveBranchMode(qrToken: string) {
    const match = /^(takeaway|delivery)-([a-zA-Z0-9_-]+)$/.exec(qrToken);
    if (!match) return null;

    const mode = match[1] === 'takeaway' ? ('TAKEAWAY' as const) : ('DELIVERY' as const);
    const branchId = match[2];

    const branch = await this.prisma.branch.findUnique({
      where: { id: branchId },
      include: { restaurant: true },
    });
    if (!branch || !branch.isActive) {
      throw new NotFoundException('This QR code is not recognized');
    }
    return { branch, mode };
  }

  async getMenuByQrToken(qrToken: string) {
    const branchMode = await this.resolveBranchMode(qrToken);
    if (branchMode) {
      const { branch, mode } = branchMode;
      const categories = await this.menuCategoriesForBranch(branch.id);
      return {
        branchName: branch.name,
        tableName: mode === 'TAKEAWAY' ? 'Takeaway' : 'Delivery',
        orderMode: mode,
        allowedPaymentMethods: ['COD', 'UPI'] as const,
        categories,
      };
    }

    const table = await this.resolveTable(qrToken);
    const branch = table.floor.branch;
    const categories = await this.menuCategoriesForBranch(branch.id);
    return {
      branchName: branch.name,
      tableName: table.name ?? `Table ${table.number}`,
      categories,
    };
  }

  /** Customer-visible menu tree, shared by the table-QR page and the kiosk. */
  menuCategoriesForBranch(branchId: string) {
    return this.prisma.menuCategory.findMany({
      where: { branchId, isActive: true, showOnWebsite: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            name: true,
            description: true,
            imageUrl: true,
            price: true,
            taxRatePercent: true,
            isVeg: true,
            isVegan: true,
            spiceLevel: true,
            allergens: true,
            modifierGroups: {
              orderBy: { sortOrder: 'asc' },
              select: {
                modifierGroup: {
                  select: {
                    id: true,
                    name: true,
                    minSelect: true,
                    maxSelect: true,
                    isRequired: true,
                    modifiers: {
                      orderBy: { sortOrder: 'asc' },
                      select: {
                        id: true,
                        name: true,
                        priceAdjustment: true,
                        isDefault: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  private async resolveOrCreateCustomer(
    branchId: string,
    input: { guestName: string; customerPhone?: string; customerEmail?: string },
  ): Promise<string | undefined> {
    const name = input.guestName.trim();
    const phone = input.customerPhone?.trim() || undefined;
    const email = input.customerEmail?.trim() || undefined;

    if (!phone && !email) return undefined;

    const existing = phone
      ? await this.prisma.customer.findFirst({
          where: { branchId, phone },
          select: { id: true, name: true, email: true },
        })
      : null;

    if (existing) {
      await this.prisma.customer.update({
        where: { id: existing.id },
        data: {
          name: existing.name || name || undefined,
          email: email || existing.email || undefined,
        },
      });
      return existing.id;
    }

    const created = await this.prisma.customer.create({
      data: {
        branchId,
        name: name || null,
        phone: phone ?? null,
        email: email ?? null,
      },
      select: { id: true },
    });
    return created.id;
  }

  async createOrder(qrToken: string, payload: PublicOrderDto) {
    const branchMode = await this.resolveBranchMode(qrToken);
    if (branchMode) {
      const { branch, mode } = branchMode;
      const branchId = branch.id;
      const guestName = payload.guestName.trim();
      const customerPhone = payload.customerPhone.trim();
      const customerEmail = payload.customerEmail?.trim();
      const deliveryAddress = payload.deliveryAddress?.trim();
      const deliveryPincode = payload.deliveryPincode?.trim() || '000000';
      const paymentMethod = payload.paymentMethod;

      if (mode === 'DELIVERY') {
        if (!deliveryAddress || deliveryAddress.length < 5) {
          throw new BadRequestException('Delivery address is required');
        }
      }

      if (!paymentMethod || !['COD', 'UPI'].includes(paymentMethod)) {
        throw new BadRequestException('Only COD and UPI payment options are allowed');
      }

      const customerId = await this.resolveOrCreateCustomer(branchId, {
        guestName,
        customerPhone,
        customerEmail,
      });

      const createdById = (
        await this.prisma.userBranch.findFirst({
          where: { branchId },
          orderBy: { userId: 'asc' },
        })
      )?.userId;
      if (!createdById) {
        throw new NotFoundException('This branch has no staff to receive the order');
      }

      const noteParts = [
        mode === 'TAKEAWAY' ? 'QR Takeaway' : 'QR Delivery',
        `Name: ${guestName}`,
        `Phone: ${customerPhone}`,
      ];
      if (deliveryAddress) noteParts.push(`Address: ${deliveryAddress}`);
      noteParts.push(`Payment: ${paymentMethod}`);
      if (customerEmail) noteParts.push(`Email: ${customerEmail}`);

      return this.ordersService.createOrder(
        branchId,
        createdById,
        {
          type: mode,
          guestName,
          customerId,
          notes: noteParts.join(' · '),
          ...(mode === 'DELIVERY'
            ? {
                delivery: {
                  address: deliveryAddress!,
                  pincode: deliveryPincode,
                  phone: customerPhone,
                },
              }
            : {}),
          items: payload.items,
        },
        { channel: 'ONLINE' },
      );
    }

    const table = await this.resolveTable(qrToken);
    const branchId = table.floor.branchId;
    const guestName = payload.guestName.trim();
    const customerPhone = payload.customerPhone?.trim();
    const customerEmail = payload.customerEmail?.trim();

    const customerId = await this.resolveOrCreateCustomer(branchId, {
      guestName,
      customerPhone,
      customerEmail,
    });

    const noteParts = [`QR Table · Name: ${guestName}`];
    if (customerPhone) noteParts.push(`Phone: ${customerPhone}`);
    if (customerEmail) noteParts.push(`Email: ${customerEmail}`);
    const orderNotes = noteParts.join(' · ');

    const openOrder = await this.prisma.order.findFirst({
      where: { branchId, tableId: table.id, status: 'OPEN' },
    });
    if (openOrder) {
      const updated = await this.ordersService.addItems(
        branchId,
        openOrder.id,
        payload.items,
        {
          enforceModifierLimits: true,
          websiteOnly: true,
        },
      );
      await this.prisma.order.update({
        where: { id: openOrder.id },
        data: {
          guestName: openOrder.guestName || guestName,
          ...(customerId && !openOrder.customerId ? { customerId } : {}),
          notes: openOrder.notes ? `${openOrder.notes} | ${orderNotes}` : orderNotes,
        },
      });
      return updated;
    }

    const createdById =
      table.assignedWaiterId ??
      (
        await this.prisma.userBranch.findFirst({
          where: { branchId },
          orderBy: { userId: 'asc' },
        })
      )?.userId;
    if (!createdById) {
      throw new NotFoundException(
        'This branch has no staff to receive the order',
      );
    }

    return this.ordersService.createOrder(
      branchId,
      createdById,
      {
        type: 'QR_ORDER',
        tableId: table.id,
        guestName,
        customerId,
        notes: orderNotes,
        items: payload.items,
      },
      { channel: 'ONLINE' },
    );
  }

  /** Live status of the table's current tab, for the guest's QR page. */
  async getStatus(qrToken: string) {
    const branchMode = await this.resolveBranchMode(qrToken);
    if (branchMode) {
      return { order: null, openRequests: [] };
    }

    const table = await this.resolveTable(qrToken);
    const order = await this.prisma.order.findFirst({
      where: { tableId: table.id, status: { in: ['OPEN', 'BILLED'] } },
      orderBy: { createdAt: 'desc' },
      select: {
        orderNumber: true,
        status: true,
        acceptance: true,
        totalAmount: true,
        items: {
          select: {
            id: true,
            nameSnapshot: true,
            quantity: true,
            status: true,
          },
        },
      },
    });
    const requests = await this.prisma.tableRequest.findMany({
      where: { tableId: table.id, resolvedAt: null },
      select: { type: true },
    });
    return { order, openRequests: requests.map((r) => r.type) };
  }

  /** "Call waiter" / "Bring the bill". One open request per type per table. */
  async createRequest(qrToken: string, type: 'WAITER' | 'BILL') {
    const table = await this.resolveTable(qrToken);
    const branchId = table.floor.branchId;
    const existing = await this.prisma.tableRequest.findFirst({
      where: { tableId: table.id, type, resolvedAt: null },
    });
    if (existing) return { ok: true, alreadyRequested: true };

    const request = await this.prisma.tableRequest.create({
      data: { branchId, tableId: table.id, type },
    });
    this.realtime.emitToBranch(branchId, 'table.request', { id: request.id });
    const tableName = table.name ?? `Table ${table.number}`;
    try {
      await this.notifications.notifyByPermission(branchId, 'tables.manage', {
        type: type === 'BILL' ? 'table.bill' : 'table.waiter',
        title:
          type === 'BILL'
            ? `${tableName} wants the bill`
            : `${tableName} needs a waiter`,
        body: 'Requested from the table QR code',
        entity: 'Table',
        entityId: table.id,
      });
    } catch {
      // Best-effort: the request row and live event already exist.
    }
    return { ok: true, alreadyRequested: false };
  }
}
