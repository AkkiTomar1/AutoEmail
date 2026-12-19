import { Injectable } from '@nestjs/common';
import type {
  EmailLogDto,
  EmailLogStatus,
  PaginatedLogsResponse,
} from '@autoemail/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateEmailLogInput {
  templateId: string | null;
  recipient: string;
  subject: string;
  status: EmailLogStatus;
  providerId: string | null;
  error: string | null;
}

@Injectable()
export class LogsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateEmailLogInput): Promise<EmailLogDto> {
    const row = await this.prisma.emailLog.create({
      data: {
        templateId: input.templateId,
        recipient: input.recipient,
        subject: input.subject,
        status: input.status,
        providerId: input.providerId,
        error: input.error,
      },
      include: {
        template: {
          select: { name: true },
        },
      },
    });

    return {
      id: row.id,
      templateId: row.templateId,
      templateName: row.template?.name ?? null,
      recipient: row.recipient,
      subject: row.subject,
      status: row.status === 'SENT' ? 'SENT' : 'FAILED',
      providerId: row.providerId,
      error: row.error,
      sentAt: row.sentAt.toISOString(),
    };
  }

  async findPaginated(
    page: number,
    limit: number,
  ): Promise<PaginatedLogsResponse> {
    const skip = (page - 1) * limit;

    const [total, rows] = await Promise.all([
      this.prisma.emailLog.count(),
      this.prisma.emailLog.findMany({
        skip,
        take: limit,
        orderBy: { sentAt: 'desc' },
        include: {
          template: {
            select: { name: true },
          },
        },
      }),
    ]);

    const items: EmailLogDto[] = rows.map((row) => ({
      id: row.id,
      templateId: row.templateId,
      templateName: row.template?.name ?? null,
      recipient: row.recipient,
      subject: row.subject,
      status: row.status === 'SENT' ? 'SENT' : 'FAILED',
      providerId: row.providerId,
      error: row.error,
      sentAt: row.sentAt.toISOString(),
    }));

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
