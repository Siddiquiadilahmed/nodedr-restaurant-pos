import { ForbiddenException, Injectable } from '@nestjs/common';
import type { SessionUser } from '@atlantech-pos/types';
import { PrismaService } from '../../prisma/prisma.service';

const RESTAURANT_WIDE_ROLES = new Set(['OWNER', 'ADMINISTRATOR']);

@Injectable()
export class BranchAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async assertAccess(
    restaurantIdOrUser: string | SessionUser,
    branchId: string,
  ): Promise<void> {
    if (!branchId) {
      throw new ForbiddenException('Branch is required');
    }

    const isSessionUser = typeof restaurantIdOrUser === 'object';
    const restaurantId = isSessionUser
      ? restaurantIdOrUser.restaurantId
      : restaurantIdOrUser;

    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, restaurantId, isActive: true },
      select: { id: true },
    });

    if (!branch) {
      throw new ForbiddenException('Branch not found or not accessible');
    }

    if (!isSessionUser) {
      return;
    }

    const roleName = restaurantIdOrUser.roleName?.toUpperCase() ?? '';
    if (RESTAURANT_WIDE_ROLES.has(roleName)) {
      return;
    }

    const assigned = await this.prisma.userBranch.findUnique({
      where: {
        userId_branchId: {
          userId: restaurantIdOrUser.id,
          branchId,
        },
      },
      select: { branchId: true },
    });

    if (!assigned) {
      throw new ForbiddenException('You are not assigned to this branch');
    }
  }
}
