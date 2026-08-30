import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';

export type SupportMessage = {
  id: string;
  ticketId: string;
  senderRole: 'client' | 'admin';
  senderName: string;
  body: string;
  createdAt: string;
};

export type SupportTicket = {
  id: string;
  subject: string;
  organizationName: string;
  contactEmail: string;
  contactName: string;
  status: 'open' | 'answered' | 'closed';
  unreadByAdmin: number;
  unreadByClient: number;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessage[];
};

@Injectable()
export class SupportService {
  private tickets = new Map<string, SupportTicket>();

  listForAdmin(): SupportTicket[] {
    return [...this.tickets.values()].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  listForClient(email: string): SupportTicket[] {
    return [...this.tickets.values()]
      .filter((t) => t.contactEmail.toLowerCase() === email.toLowerCase())
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  get(id: string, userRole: string, userEmail?: string): SupportTicket {
    const ticket = this.tickets.get(id);
    if (!ticket) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Ticket not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && ticket.contactEmail.toLowerCase() !== (userEmail ?? '').toLowerCase()) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return ticket;
  }

  create(input: {
    subject: string;
    organizationName: string;
    contactEmail: string;
    contactName: string;
    message: string;
  }): SupportTicket {
    const id = 'tkt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const now = new Date().toISOString();
    const msg: SupportMessage = {
      id: 'msg_' + Date.now(),
      ticketId: id,
      senderRole: 'client',
      senderName: input.contactName,
      body: input.message,
      createdAt: now,
    };
    const ticket: SupportTicket = {
      id,
      subject: input.subject,
      organizationName: input.organizationName,
      contactEmail: input.contactEmail,
      contactName: input.contactName,
      status: 'open',
      unreadByAdmin: 1,
      unreadByClient: 0,
      createdAt: now,
      updatedAt: now,
      messages: [msg],
    };
    this.tickets.set(id, ticket);
    return ticket;
  }

  reply(id: string, senderRole: 'client' | 'admin', senderName: string, body: string, userRole: string, userEmail?: string): SupportTicket {
    const ticket = this.get(id, userRole, userEmail);
    const now = new Date().toISOString();
    ticket.messages.push({
      id: 'msg_' + Date.now(),
      ticketId: id,
      senderRole,
      senderName,
      body,
      createdAt: now,
    });
    ticket.updatedAt = now;
    if (senderRole === 'admin') {
      ticket.status = 'answered';
      ticket.unreadByClient += 1;
    } else {
      ticket.status = 'open';
      ticket.unreadByAdmin += 1;
    }
    return ticket;
  }

  markRead(id: string, reader: 'admin' | 'client', userRole: string, userEmail?: string): SupportTicket {
    const ticket = this.get(id, userRole, userEmail);
    if (reader === 'admin') ticket.unreadByAdmin = 0;
    else ticket.unreadByClient = 0;
    return ticket;
  }

  adminUnreadCount(): number {
    return [...this.tickets.values()].reduce((n, t) => n + t.unreadByAdmin, 0);
  }
}
