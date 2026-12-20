import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { NotificationType } from "@prisma/client";
import { z } from 'zod';
import { prisma } from "../common/prisma.js";
import { zodErrorMessage } from "../common/zod-validation.js";

export type NotificationPrefs = {
  callbacks: boolean;
  campaignAlerts: boolean;
  supportReplies: boolean;
  billingAlerts: boolean;
  quotaAlerts: boolean;
  importAlerts: boolean;
  systemAlerts: boolean;
};

const DEFAULT_PREFS: NotificationPrefs = {
  callbacks: true,
  campaignAlerts: true,
  supportReplies: true,
  billingAlerts: true,
  quotaAlerts: true,
  importAlerts: true,
  systemAlerts: true,
};

export const NotificationPrefsSchema = z.object({
  callbacks: z.boolean(),
  campaignAlerts: z.boolean(),
  supportReplies: z.boolean(),
  billingAlerts: z.boolean(),
  quotaAlerts: z.boolean(),
  importAlerts: z.boolean(),
  systemAlerts: z.boolean(),
});

type CreateNotificationInput = {
  userId: string;
  organizationId?: string | null;
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
  metadata?: Record<string, unknown>;
};

function prefKeyForType(type: NotificationType): keyof NotificationPrefs {
  switch (type) {
    case 'callback_due':
    case 'callback_missed':
      return 'callbacks';
    case 'campaign_state':
      return 'campaignAlerts';
    case 'support_reply':
      return 'supportReplies';
    case 'billing_low_balance':
      return 'billingAlerts';
    case 'quota_warning':
      return 'quotaAlerts';
    case 'import_complete':
    case 'import_failed':
      return 'importAlerts';
    case 'webhook_failed':
    case 'system':
    default:
      return 'systemAlerts';
  }
}

@Injectable()
export class NotificationsService {
  async getPreferences(userId: string): Promise<NotificationPrefs> {
    const row = await prisma.notificationPreference.findUnique({ where: { userId } });
    if (!row) return { ...DEFAULT_PREFS };
    return {
      callbacks: row.callbacks,
      campaignAlerts: row.campaignAlerts,
      supportReplies: row.supportReplies,
      billingAlerts: row.billingAlerts,
      quotaAlerts: row.quotaAlerts,
      importAlerts: row.importAlerts,
      systemAlerts: row.systemAlerts,
    };
  }

  async setPreferences(userId: string, prefs: NotificationPrefs) {
    const parsed = NotificationPrefsSchema.safeParse(prefs);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: zodErrorMessage(parsed.error),
      });
    }
    const row = await prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...parsed.data },
      update: parsed.data,
    });
    return {
      callbacks: row.callbacks,
      campaignAlerts: row.campaignAlerts,
      supportReplies: row.supportReplies,
      billingAlerts: row.billingAlerts,
      quotaAlerts: row.quotaAlerts,
      importAlerts: row.importAlerts,
      systemAlerts: row.systemAlerts,
    };
  }

  private async isTypeEnabled(userId: string, type: NotificationType): Promise<boolean> {
    const prefs = await this.getPreferences(userId);
    return prefs[prefKeyForType(type)];
  }

  async create(input: CreateNotificationInput) {
    const enabled = await this.isTypeEnabled(input.userId, input.type);
    if (!enabled) {
      return null;
    }
    return prisma.notification.create({
      data: {
        userId: input.userId,
        organizationId: input.organizationId ?? null,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        href: input.href ?? null,
        metadata: (input.metadata ?? {}) as object,
      },
    });
  }

  async list(userId: string, limit = 30) {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.notification.count({ where: { userId, read: false } }),
    ]);

    return {
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        href: n.href,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
        metadata: n.metadata,
      })),
      unreadCount,
    };
  }

  async markRead(id: string, userId: string) {
    const n = await prisma.notification.findUnique({ where: { id } });
    if (!n) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Notification not found' });
    if (n.userId !== userId) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    return prisma.notification.update({ where: { id }, data: { read: true } });
  }

  async markAllRead(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { success: true };
  }

  async unreadCount(userId: string) {
    const count = await prisma.notification.count({ where: { userId, read: false } });
    return { count };
  }
}
