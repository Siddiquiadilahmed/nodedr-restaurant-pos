import { ForbiddenException, Injectable } from '@nestjs/common';
import type { SessionUser } from '@atlantech-pos/types';
import { PrismaService } from '../../prisma/prisma.service';

const RESTAURANT_WIDE_ROLES = new Set(['OWNER', 'ADMINISTRATOR']);

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private isRestaurantWide(user?: SessionUser): boolean {
    if (!user) return false;
    return RESTAURANT_WIDE_ROLES.has(user.roleName?.toUpperCase() ?? '');
  }

  private async resolveAccessibleBranches(user: SessionUser) {
    if (this.isRestaurantWide(user)) {
      return this.prisma.branch.findMany({
        where: { restaurantId: user.restaurantId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      });
    }

    const assignments = await this.prisma.userBranch.findMany({
      where: { userId: user.id },
      select: { branchId: true },
    });
    const branchIds = assignments.map((a) => a.branchId);
    if (branchIds.length === 0) return [];

    return this.prisma.branch.findMany({
      where: {
        id: { in: branchIds },
        restaurantId: user.restaurantId,
        isActive: true,
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  async getSummary(branchId: string) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      revenueAgg,
      ordersToday,
      orderTypeCounts,
      tableCounts,
      kitchenQueue,
      recentOrders,
    ] = await Promise.all([
      this.prisma.order.aggregate({
        where: { branchId, status: 'PAID', billedAt: { gte: startOfDay } },
        _sum: { totalAmount: true },
      }),
      this.prisma.order.count({
        where: { branchId, createdAt: { gte: startOfDay } },
      }),
      this.prisma.order.groupBy({
        by: ['channel'],
        where: { branchId, createdAt: { gte: startOfDay } },
        _count: true,
      }),
      this.prisma.table.groupBy({
        by: ['status'],
        where: { floor: { branchId } },
        _count: true,
      }),
      this.prisma.kot.groupBy({
        by: ['status'],
        where: {
          order: { branchId },
          status: { notIn: ['SERVED', 'CANCELLED'] },
        },
        _count: true,
      }),
      this.prisma.order.findMany({
        where: { branchId, status: 'PAID' },
        orderBy: { billedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          orderNumber: true,
          type: true,
          totalAmount: true,
          billedAt: true,
        },
      }),
    ]);

    const tableStatusMap = Object.fromEntries(
      tableCounts.map((row) => [row.status, row._count]),
    );
    const kitchenQueueMap = Object.fromEntries(
      kitchenQueue.map((row) => [row.status, row._count]),
    );
    const channels = orderTypeCounts.reduce(
      (acc, row) => {
        if (row.channel === 'ONLINE') {
          acc.online += row._count;
        } else {
          acc.offline += row._count;
        }
        return acc;
      },
      { online: 0, offline: 0 },
    );

    return {
      todayRevenue: Number(revenueAgg._sum.totalAmount ?? 0),
      todayOrders: ordersToday,
      channels,
      tables: {
        available: tableStatusMap.AVAILABLE ?? 0,
        occupied: tableStatusMap.OCCUPIED ?? 0,
        reserved: tableStatusMap.RESERVED ?? 0,
        cleaning: tableStatusMap.CLEANING ?? 0,
        outOfService: tableStatusMap.OUT_OF_SERVICE ?? 0,
      },
      kitchenQueue: {
        new: kitchenQueueMap.NEW ?? 0,
        accepted: kitchenQueueMap.ACCEPTED ?? 0,
        preparing: kitchenQueueMap.PREPARING ?? 0,
        ready: kitchenQueueMap.READY ?? 0,
      },
      recentOrders,
    };
  }

  async getTrends(branchId: string, days = 14) {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    const [orders, wasteLogs] = await Promise.all([
      this.prisma.order.findMany({
        where: { branchId, status: 'PAID', billedAt: { gte: since } },
        select: { totalAmount: true, billedAt: true },
      }),
      this.prisma.wasteLog.findMany({
        where: { branchId, createdAt: { gte: since } },
        select: { quantity: true, unitCostAtWaste: true, createdAt: true },
      }),
    ]);

    const dateKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const revenueByDay = new Map<string, number>();
    const wasteByDay = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(d.getDate() + i);
      const key = dateKey(d);
      revenueByDay.set(key, 0);
      wasteByDay.set(key, 0);
    }

    for (const order of orders) {
      if (!order.billedAt) continue;
      const key = dateKey(order.billedAt);
      if (revenueByDay.has(key)) {
        revenueByDay.set(
          key,
          revenueByDay.get(key)! + Number(order.totalAmount),
        );
      }
    }

    for (const log of wasteLogs) {
      const key = dateKey(log.createdAt);
      if (wasteByDay.has(key)) {
        const cost = Number(log.quantity) * Number(log.unitCostAtWaste);
        wasteByDay.set(key, wasteByDay.get(key)! + cost);
      }
    }

    return {
      revenue: [...revenueByDay.entries()].map(([date, amount]) => ({
        date,
        amount: Math.round(amount * 100) / 100,
      })),
      waste: [...wasteByDay.entries()].map(([date, cost]) => ({
        date,
        cost: Math.round(cost * 100) / 100,
      })),
    };
  }

  async getOverview(user: SessionUser, selectedBranchId?: string) {
    const accessibleBranches = await this.resolveAccessibleBranches(user);
    const canViewAllBranches = this.isRestaurantWide(user);

    if (!canViewAllBranches) {
      throw new ForbiddenException(
        'Only restaurant administrators can view multi-branch overview',
      );
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const branchRows = await Promise.all(
      accessibleBranches.map(async (b) => {
        const [revAgg, orderCount, paidCount, activeKot] = await Promise.all([
          this.prisma.order.aggregate({
            where: {
              branchId: b.id,
              status: 'PAID',
              billedAt: { gte: startOfDay },
            },
            _sum: { totalAmount: true },
          }),
          this.prisma.order.count({
            where: { branchId: b.id, createdAt: { gte: startOfDay } },
          }),
          this.prisma.order.count({
            where: {
              branchId: b.id,
              status: 'PAID',
              billedAt: { gte: startOfDay },
            },
          }),
          this.prisma.kot.count({
            where: {
              order: { branchId: b.id },
              status: { notIn: ['SERVED', 'CANCELLED'] },
            },
          }),
        ]);

        return {
          branchId: b.id,
          branchName: b.name,
          branchCode: null,
          todayRevenue: Number(revAgg._sum.totalAmount ?? 0),
          todayOrders: orderCount,
          paidOrdersToday: paidCount,
          activeKitchenQueue: activeKot,
        };
      }),
    );

    const combined = branchRows.reduce(
      (acc, row) => {
        acc.todayRevenue += row.todayRevenue;
        acc.todayOrders += row.todayOrders;
        acc.paidOrdersToday += row.paidOrdersToday;
        acc.activeKitchenQueue += row.activeKitchenQueue;
        return acc;
      },
      {
        todayRevenue: 0,
        todayOrders: 0,
        paidOrdersToday: 0,
        activeKitchenQueue: 0,
      },
    );

    return {
      canViewMultiBranch: true,
      selectedBranchId: selectedBranchId ?? null,
      combined: {
        ...combined,
        todayRevenue: Math.round(combined.todayRevenue * 100) / 100,
      },
      branches: branchRows,
    };
  }
}
