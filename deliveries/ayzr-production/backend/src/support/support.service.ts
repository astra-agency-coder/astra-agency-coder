import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.module';
import { AuthUserPayload } from '../auth/jwt.strategy';
import {
  CreateTicketDto,
  PostMessageDto,
  UpdateTicketStatusDto,
} from './dto/support.dto';

/** Basic content guardrail: blocks non-trading abuse patterns. */
const BLOCKED_PATTERNS = [
  /\b(hack|steal|xss|inject|phish|phishing|launder|money.?launder)\b/i,
  /(اختراق|سرقة|تزوير|غسيل الأموال)/,
];

const STAFF_ROLES = ['SUPER_ADMIN', 'ANALYST', 'SUPPORT_AGENT'];

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Auto-prioritized queue (VIP_GOLD 3 > PRO 2 > FREE 1), newest activity
   * first. Staff see the global queue; users only their own tickets.
   */
  async listQueue(auth: AuthUserPayload, status?: 'OPEN' | 'ANSWERED' | 'CLOSED') {
    const isStaff = STAFF_ROLES.includes(auth.role);
    const tickets = await this.prisma.supportTicket.findMany({
      where: isStaff
        ? { ...(status ? { status } : { status: { not: 'CLOSED' } }) }
        : { userId: auth.id },
      orderBy: [{ priorityWeight: 'desc' }, { lastMessageAt: 'desc' }],
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, email: true, tier: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { messages: true } },
      },
    });
    return {
      tickets: tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        status: t.status,
        priorityWeight: t.priorityWeight,
        user: t.user,
        lastMessage: t.messages[0]
          ? {
              messageText: t.messages[0].messageText,
              createdAt: t.messages[0].createdAt,
              senderId: t.messages[0].senderId,
            }
          : null,
        messageCount: t._count.messages,
        lastMessageAt: t.lastMessageAt,
        createdAt: t.createdAt,
      })),
    };
  }

  async createTicket(auth: AuthUserPayload, dto: CreateTicketDto) {
    this.assertAllowed(dto.message);
    const maxOpen = this.config.get<number>('supportMaxOpenTickets') ?? 3;
    const openCount = await this.prisma.supportTicket.count({
      where: { userId: auth.id, status: { not: 'CLOSED' } },
    });
    if (openCount >= maxOpen) throw new BadRequestException('MAX_OPEN_TICKETS_REACHED');

    const priorityWeight = auth.tier === 'VIP_GOLD' ? 3 : auth.tier === 'PRO' ? 2 : 1;
    const ticket = await this.prisma.supportTicket.create({
      data: {
        userId: auth.id,
        subject: dto.subject,
        priorityWeight,
        status: 'OPEN',
        messages: { create: { senderId: auth.id, messageText: dto.message } },
      },
    });
    return { ticket };
  }

  async getTicketMessages(auth: AuthUserPayload, ticketId: string) {
    const ticket = await this.ensureExists(ticketId);
    const isStaff = STAFF_ROLES.includes(auth.role);
    if (!isStaff && ticket.userId !== auth.id) throw new ForbiddenException('NOT_YOUR_TICKET');

    const messages = await this.prisma.supportMessage.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      include: { sender: { select: { id: true, fullName: true, role: true } } },
    });
    return { ticket, messages };
  }

  async postMessage(auth: AuthUserPayload, ticketId: string, dto: PostMessageDto) {
    this.assertAllowed(dto.message);
    const ticket = await this.ensureExists(ticketId);
    const isStaff = STAFF_ROLES.includes(auth.role);
    if (!isStaff && ticket.userId !== auth.id) throw new ForbiddenException('NOT_YOUR_TICKET');
    if (ticket.status === 'CLOSED') throw new BadRequestException('TICKET_CLOSED');

    const [message, updatedTicket] = await this.prisma.$transaction([
      this.prisma.supportMessage.create({
        data: { ticketId, senderId: auth.id, messageText: dto.message },
      }),
      this.prisma.supportTicket.update({
        where: { id: ticketId },
        data: {
          lastMessageAt: new Date(),
          status: isStaff ? 'ANSWERED' : 'OPEN',
        },
      }),
    ]);
    return { message, ticket: updatedTicket };
  }

  async updateStatus(ticketId: string, dto: UpdateTicketStatusDto) {
    await this.ensureExists(ticketId);
    const ticket = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: dto.status },
    });
    return { ticket };
  }

  private async ensureExists(ticketId: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');
    return ticket;
  }

  private assertAllowed(message: string): void {
    for (const pattern of BLOCKED_PATTERNS) {
      if (pattern.test(message)) throw new ForbiddenException('CONTENT_NOT_ALLOWED');
    }
  }
}
