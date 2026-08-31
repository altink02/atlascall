import { Injectable, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { can } from '@atlascall/rbac';
import type { CreateUserDto, UpdateUserDto } from './dto/users.dto.js';

const prisma = new PrismaClient();

@Injectable()
export class UsersService {
  private assertManage(userRole: string) {
    if (!can(userRole as any, 'tenant.users.manage') && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    }
  }

  async list(userRole: string, userOrgId: string | null) {
    this.assertManage(userRole);
    const where =
      userRole === 'PLATFORM_SUPER_ADMIN'
        ? {}
        : userOrgId
          ? { organizationId: userOrgId }
          : { organizationId: null };
    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        organizationId: true,
      },
    });
    return users.map((u) => ({
      ...u,
      status: u.active ? (u.lastLoginAt ? 'active' : 'invited') : 'offline',
    }));
  }

  async create(userRole: string, userOrgId: string | null, dto: CreateUserDto) {
    this.assertManage(userRole);

    const targetOrgId =
      userRole === 'PLATFORM_SUPER_ADMIN' ? (dto.organizationId ?? userOrgId) : userOrgId;

    if (!targetOrgId) {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const existing = await prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already registered' });
    }

    if (userRole !== 'PLATFORM_SUPER_ADMIN' && dto.role === 'TENANT_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only platform admins can create tenant admins' });
    }

    const org = await prisma.organization.findUnique({ where: { id: targetOrgId } });
    if (!org) {
      throw new BadRequestException({ code: 'ORG_NOT_FOUND', message: 'Organization not found' });
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
        role: dto.role,
        organizationId: targetOrgId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        organizationId: true,
      },
    });

    return { ...user, status: 'invited' };
  }

  async update(userRole: string, userOrgId: string | null, id: string, dto: UpdateUserDto) {
    this.assertManage(userRole);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && user.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    if (
      dto.role !== undefined &&
      userRole !== 'PLATFORM_SUPER_ADMIN' &&
      dto.role === 'TENANT_ADMIN'
    ) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cannot elevate user to tenant admin' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        organizationId: true,
      },
    });

    return {
      ...updated,
      status: updated.active ? (updated.lastLoginAt ? 'active' : 'invited') : 'offline',
    };
  }
}
