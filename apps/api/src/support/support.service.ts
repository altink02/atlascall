import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaClient, SupportTicketStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service.js';

const prisma = new PrismaClient();

function toTicketDto(row: {
  id: string;
  subject: string;
  organizationName: string;
  contactEmail: string;
  contactName: string;
  status: SupportTicketStatus;
  unreadByAdmin: number;
  unreadByClient: number;
  createdAt: Date;
  updatedAt: Date;
  messages: {
    id: string;
    ticketId: string;
    senderRole: string;
    senderName: string;
    body: string;
    createdAt: Date;
  }[];
}) {
  return {
    id: row.id,
    subject: row.subject,
    organizationName: row.organizationName,
    contactEmail: row.contactEmail,
    contactName: row.contactName,
    status: row.status,
    unreadByAdmin: row.unreadByAdmin,
    unreadByClient: row.unreadByClient,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    messages: row.messages.map((m) => ({
      id: m.id,
      ticketId: m.ticketId,
      senderRole: m.senderRole,
      senderName: m.senderName,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

@Injectable()
export class SupportService {
  constructor(private readonly notifications: NotificationsService) {}

  async listForAdmin() {
    const rows = await prisma.supportTicket.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    return rows.map(toTicketDto);
  }

  async listForClient(email: string, orgId?: string | null) {
    const rows = await prisma.supportTicket.findMany({
      where: {
        OR: [
          { contactEmail: { equals: email, mode: 'insensitive' } },
          ...(orgId ? [{ organizationId: orgId }] : []),
        ],
      },
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    return rows.map(toTicketDto);
  }

  async get(id: string, userRole: string, userEmail?: string) {
    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Ticket not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && ticket.contactEmail.toLowerCase() !== (userEmail ?? '').toLowerCase()) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return toTicketDto(ticket);
  }

  async create(input: {
    subject: string;
    organizationName: string;
    contactEmail: string;
    contactName: string;
    message: string;
    organizationId?: string | null;
    contactUserId?: string | null;
  }) {
    const ticket = await prisma.supportTicket.create({
      data: {
        subject: input.subject,
        organizationName: input.organizationName,
        contactEmail: input.contactEmail,
        contactName: input.contactName,
        organizationId: input.organizationId ?? null,
        contactUserId: input.contactUserId ?? null,
        unreadByAdmin: 1,
        messages: {
          create: {
            senderRole: 'client',
            senderName: input.contactName,
            body: input.message,
          },
        },
      },
      include: { messages: true },
    });

    const admins = await prisma.user.findMany({
      where: { role: 'PLATFORM_SUPER_ADMIN', active: true },
      select: { id: true },
    });
    for (const admin of admins) {
      await this.notifications.create({
        userId: admin.id,
        type: 'system',
        title: 'New support ticket',
        body: input.subject,
        href: '/platform',
        metadata: { ticketId: ticket.id },
      });
    }

    return toTicketDto({ ...ticket, messages: ticket.messages });
  }

  async reply(
    id: string,
    senderRole: 'client' | 'admin',
    senderName: string,
    body: string,
    userRole: string,
    userEmail?: string,
  ) {
    await this.get(id, userRole, userEmail);

    await prisma.supportMessage.create({
      data: { ticketId: id, senderRole, senderName, body },
    });

    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: {
        status: senderRole === 'admin' ? 'answered' : 'open',
        unreadByAdmin: senderRole === 'client' ? { increment: 1 } : 0,
        unreadByClient: senderRole === 'admin' ? { increment: 1 } : 0,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (senderRole === 'admin' && ticket.contactUserId) {
      await this.notifications.create({
        userId: ticket.contactUserId,
        organizationId: ticket.organizationId,
        type: 'support_reply',
        title: 'Support replied',
        body: ticket.subject,
        href: '/app/support',
        metadata: { ticketId: id },
      });
    }

    return toTicketDto(ticket);
  }

  async markRead(id: string, reader: 'admin' | 'client', userRole: string, userEmail?: string) {
    await this.get(id, userRole, userEmail);
    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: reader === 'admin' ? { unreadByAdmin: 0 } : { unreadByClient: 0 },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    return toTicketDto(ticket);
  }

  async adminUnreadCount() {
    const count = await prisma.supportTicket.aggregate({ _sum: { unreadByAdmin: true } });
    return count._sum.unreadByAdmin ?? 0;
  }
}
