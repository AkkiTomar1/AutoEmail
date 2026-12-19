import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Template } from '@prisma/client';
import {
  CreateTemplateDto,
  TemplateDto,
  UpdateTemplateDto,
  extractTemplateVariables,
} from '@autoemail/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private toDto(template: Template): TemplateDto {
    let variables: string[] = [];
    try {
      const parsed = JSON.parse(template.variables) as unknown;
      if (Array.isArray(parsed)) {
        variables = parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      variables = extractTemplateVariables(template.subject, template.htmlBody);
    }

    return {
      id: template.id,
      name: template.name,
      subject: template.subject,
      htmlBody: template.htmlBody,
      variables,
      createdAt: template.createdAt.toISOString(),
      updatedAt: template.updatedAt.toISOString(),
    };
  }

  async findAll(): Promise<TemplateDto[]> {
    const rows = await this.prisma.template.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.toDto(row));
  }

  async findOne(id: string): Promise<TemplateDto> {
    const row = await this.prisma.template.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException(`Template with id "${id}" not found`);
    }
    return this.toDto(row);
  }

  async create(dto: CreateTemplateDto): Promise<TemplateDto> {
    const existing = await this.prisma.template.findUnique({
      where: { name: dto.name },
    });
    if (existing) {
      throw new ConflictException(
        `A template named "${dto.name}" already exists`,
      );
    }

    const variables =
      dto.variables && dto.variables.length > 0
        ? Array.from(new Set(dto.variables))
        : extractTemplateVariables(dto.subject, dto.htmlBody);

    const created = await this.prisma.template.create({
      data: {
        name: dto.name,
        subject: dto.subject,
        htmlBody: dto.htmlBody,
        variables: JSON.stringify(variables),
      },
    });

    return this.toDto(created);
  }

  async update(id: string, dto: UpdateTemplateDto): Promise<TemplateDto> {
    const current = await this.prisma.template.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException(`Template with id "${id}" not found`);
    }

    if (dto.name && dto.name !== current.name) {
      const duplicate = await this.prisma.template.findUnique({
        where: { name: dto.name },
      });
      if (duplicate) {
        throw new ConflictException(
          `A template named "${dto.name}" already exists`,
        );
      }
    }

    const nextSubject = dto.subject ?? current.subject;
    const nextHtmlBody = dto.htmlBody ?? current.htmlBody;
    const variables =
      dto.variables && dto.variables.length > 0
        ? Array.from(new Set(dto.variables))
        : extractTemplateVariables(nextSubject, nextHtmlBody);

    const updated = await this.prisma.template.update({
      where: { id },
      data: {
        name: dto.name ?? current.name,
        subject: nextSubject,
        htmlBody: nextHtmlBody,
        variables: JSON.stringify(variables),
      },
    });

    return this.toDto(updated);
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const current = await this.prisma.template.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException(`Template with id "${id}" not found`);
    }
    await this.prisma.template.delete({ where: { id } });
    return { deleted: true, id };
  }
}
