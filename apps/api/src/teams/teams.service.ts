import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { assertTenantAccess } from '../common/org-scope.js';
import {
  CreateTeamSchema,
  UpdateTeamSchema,
  AddTeamMemberSchema,
} from './dto/teams.dto.js';

const prisma = new PrismaClient();

@Injectable()
export class TeamsService {
  resolveOrgId(
    userRole: string,
    userOrgId: string | null | undefined,
    queryOrgId?: string | null,
  ): string {
    if (userRole === 'PLATFORM_SUPER_ADMIN') {
      const orgId = queryOrgId || userOrgId;
      if (!orgId) {
        throw new BadRequestException({ code: 'NO_ORG', message: 'organizationId required' });
      }
      return orgId;
    }
    if (!userOrgId) {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    if (queryOrgId && queryOrgId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cross-tenant access denied' });
    }
    return userOrgId;
  }

  private toDto(row: {
    id: string;
    organizationId: string;
    name: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
    members?: { id: string; userId: string; role: string; createdAt: Date }[];
    _count?: { members: number };
  }) {
    return {
      id: row.id,
      organizationId: row.organizationId,
      name: row.name,
      description: row.description ?? '',
      memberCount: row._count?.members ?? row.members?.length ?? 0,
      members: (row.members ?? []).map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        createdAt: m.createdAt.toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async list(userRole: string, userOrgId: string | null, queryOrgId?: string) {
    const organizationId = this.resolveOrgId(userRole, userOrgId, queryOrgId);
    const rows = await prisma.team.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      include: {
        members: true,
        _count: { select: { members: true } },
      },
    });
    return { teams: rows.map((r) => this.toDto(r)) };
  }

  async get(id: string, userRole: string, userOrgId: string | null) {
    const row = await prisma.team.findUnique({
      where: { id },
      include: {
        members: true,
        _count: { select: { members: true } },
      },
    });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Team not found' });
    assertTenantAccess(userRole, userOrgId, row.organizationId);
    return this.toDto(row);
  }

  async create(
    userRole: string,
    userOrgId: string | null,
    body: unknown,
  ) {
    const dto = CreateTeamSchema.parse(body);
    const organizationId = this.resolveOrgId(userRole, userOrgId, dto.organizationId);
    try {
      const row = await prisma.team.create({
        data: {
          organizationId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
        },
        include: {
          members: true,
          _count: { select: { members: true } },
        },
      });
      return this.toDto(row);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException({ code: 'DUPLICATE', message: 'Team name already exists' });
      }
      throw err;
    }
  }

  async update(id: string, userRole: string, userOrgId: string | null, body: unknown) {
    const dto = UpdateTeamSchema.parse(body);
    const existing = await prisma.team.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Team not found' });
    assertTenantAccess(userRole, userOrgId, existing.organizationId);

    try {
      const row = await prisma.team.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
        },
        include: {
          members: true,
          _count: { select: { members: true } },
        },
      });
      return this.toDto(row);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException({ code: 'DUPLICATE', message: 'Team name already exists' });
      }
      throw err;
    }
  }

  async delete(id: string, userRole: string, userOrgId: string | null) {
    const existing = await prisma.team.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Team not found' });
    assertTenantAccess(userRole, userOrgId, existing.organizationId);
    await prisma.team.delete({ where: { id } });
    return { deleted: true, id };
  }

  async addMember(id: string, userRole: string, userOrgId: string | null, body: unknown) {
    const dto = AddTeamMemberSchema.parse(body);
    const team = await prisma.team.findUnique({ where: { id } });
    if (!team) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Team not found' });
    assertTenantAccess(userRole, userOrgId, team.organizationId);

    const user = await prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    if (user.organizationId !== team.organizationId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'User not in team organization' });
    }

    try {
      const member = await prisma.teamMember.create({
        data: {
          teamId: id,
          userId: dto.userId,
          role: dto.role ?? 'agent',
        },
      });
      return {
        id: member.id,
        teamId: member.teamId,
        userId: member.userId,
        role: member.role,
        createdAt: member.createdAt.toISOString(),
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException({ code: 'DUPLICATE', message: 'User already on team' });
      }
      throw err;
    }
  }

  async removeMember(
    id: string,
    memberUserId: string,
    userRole: string,
    userOrgId: string | null,
  ) {
    const team = await prisma.team.findUnique({ where: { id } });
    if (!team) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Team not found' });
    assertTenantAccess(userRole, userOrgId, team.organizationId);

    const member = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: id, userId: memberUserId } },
    });
    if (!member) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Member not found' });

    await prisma.teamMember.delete({ where: { id: member.id } });
    return { deleted: true, teamId: id, userId: memberUserId };
  }
}
