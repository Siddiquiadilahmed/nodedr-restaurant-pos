import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { SessionUser } from '@atlantech-pos/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';

// Roles that run the whole restaurant see every branch of it; everyone else
// sees only the branches they were assigned to (UserBranch).
const ALL_BRANCH_ROLES = ['OWNER', 'ADMINISTRATOR'];

interface CreateBranchBody {
  name?: string;
  address?: string | null;
  phone?: string | null;
  gstNumber?: string | null;
}

@ApiTags('branches')
@Controller('v1/branches')
export class BranchesController {
  constructor(private readonly prisma: PrismaService) {}

  @Auth()
  @Get()
  listBranches(@CurrentUser() user: SessionUser) {
    const sees = ALL_BRANCH_ROLES.includes(user.roleName)
      ? {}
      : { users: { some: { userId: user.id } } };
    return this.prisma.branch.findMany({
      where: { restaurantId: user.restaurantId, isActive: true, ...sees },
      orderBy: { name: 'asc' },
    });
  }

  @Auth()
  @Post()
  async createBranch(
    @CurrentUser() user: SessionUser,
    @Body() body: CreateBranchBody,
  ) {
    if (!ALL_BRANCH_ROLES.includes(user.roleName)) {
      throw new ForbiddenException('Only restaurant owners or administrators can create branches');
    }

    const name = body?.name?.trim();
    if (!name) {
      throw new BadRequestException('Branch name is required');
    }

    return this.prisma.branch.create({
      data: {
        restaurantId: user.restaurantId,
        name,
        address: body.address?.trim() || null,
        phone: body.phone?.trim() || null,
        gstNumber: body.gstNumber?.trim() || null,
        isActive: true,
      },
    });
  }
}
