import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_TOTAL_ATTACHMENT_SIZE_BYTES,
  type EmailAttachmentDto,
  type RecipientSendResult,
  type SendEmailDto,
  type SendEmailResponse,
} from '@autoemail/shared';
import { TemplatesService } from '../templates/templates.service';
import { TemplateRendererService } from '../templates/template-renderer.service';
import { LogsService } from '../logs/logs.service';

interface SmtpErrorLike extends Error {
  code?: string;
  responseCode?: number;
}

const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 400;
const BATCH_PACING_THRESHOLD = 10;
const BATCH_PACING_DELAY_MS = 500;

export function mapGmailFriendlyError(
  rawMessage: string,
  code?: string,
  responseCode?: number,
): string {
  const lower = rawMessage.toLowerCase();

  if (
    code === 'EAUTH' ||
    responseCode === 535 ||
    lower.includes('invalid login') ||
    lower.includes('username and password not accepted') ||
    lower.includes('badcredentials')
  ) {
    return 'Gmail authentication failed. Enable 2-Step Verification on your Google Account, generate a 16-character App Password, and put it in GMAIL_APP_PASSWORD inside apps/api/.env.';
  }

  return rawMessage || 'Failed to send email through Gmail SMTP.';
}

function isRetryableError(
  responseCode?: number,
  rawMessage?: string,
  smtpCode?: string,
): boolean {
  if (
    responseCode === 400 ||
    responseCode === 401 ||
    responseCode === 403 ||
    responseCode === 422 ||
    responseCode === 535 ||
    smtpCode === 'EAUTH'
  ) {
    return false;
  }
  const lower = (rawMessage ?? '').toLowerCase();
  if (
    lower.includes('invalid login') ||
    lower.includes('badcredentials') ||
    lower.includes('username and password not accepted')
  ) {
    return false;
  }
  return true;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly gmailTransporter: Transporter | null = null;
  private readonly mailFrom: string;
  private readonly retryDelayMs = RETRY_BASE_DELAY_MS;

  constructor(
    private readonly configService: ConfigService,
    private readonly templatesService: TemplatesService,
    private readonly renderer: TemplateRendererService,
    private readonly logsService: LogsService,
  ) {
    const gmailUser = this.configService.get<string>('GMAIL_USER')?.trim();
    const gmailPass = this.configService
      .get<string>('GMAIL_APP_PASSWORD')
      ?.replace(/\s+/g, '');
    const configuredFrom = this.configService.get<string>('MAIL_FROM')?.trim();

    this.mailFrom = configuredFrom || gmailUser || '';

    if (gmailUser && gmailPass) {
      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        pool: true,
        maxConnections: 1,
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });
      this.logger.log(`Gmail SMTP initialized (from: ${this.mailFrom}, pooled)`);
    } else {
      this.logger.warn(
        'Gmail SMTP is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD in apps/api/.env.',
      );
    }
  }

  private async delay(ms: number): Promise<void> {
    if (ms <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private prepareAttachments(
    attachments?: EmailAttachmentDto[],
  ):
    | Array<{ filename: string; content: Buffer; contentType?: string }>
    | undefined {
    if (!attachments || attachments.length === 0) {
      return undefined;
    }

    let totalBytes = 0;
    const prepared = attachments.map((att) => {
      const buffer = Buffer.from(att.content, 'base64');
      if (buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
        throw new BadRequestException(
          `Attachment "${att.filename}" exceeds the ${MAX_ATTACHMENT_SIZE_BYTES / (1024 * 1024)} MB per-file limit.`,
        );
      }
      totalBytes += buffer.length;
      return {
        filename: att.filename,
        content: buffer,
        ...(att.contentType ? { contentType: att.contentType } : {}),
      };
    });

    if (totalBytes > MAX_TOTAL_ATTACHMENT_SIZE_BYTES) {
      throw new BadRequestException(
        `Total attachment size exceeds the ${MAX_TOTAL_ATTACHMENT_SIZE_BYTES / (1024 * 1024)} MB limit.`,
      );
    }

    return prepared;
  }

  private async sendSingleWithRetry(
    to: string,
    subject: string,
    content: { html?: string; text?: string },
    attachments?: Array<{
      filename: string;
      content: Buffer;
      contentType?: string;
    }>,
  ): Promise<RecipientSendResult> {
    if (!this.gmailTransporter) {
      throw new ServiceUnavailableException(
        'Gmail SMTP is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD in apps/api/.env.',
      );
    }

    let lastError = 'Unknown SMTP error';
    let lastCode: string | undefined;
    let lastResponseCode: number | undefined;
    const mode = content.text !== undefined ? 'plain-text' : 'html';

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        this.logger.log(
          `Sending email to ${to} (attempt ${attempt + 1}/${MAX_RETRIES + 1}, mode: ${mode}, from: ${this.mailFrom}, attachments: ${attachments?.length ?? 0})`,
        );

        const info = await this.gmailTransporter.sendMail({
          from: this.mailFrom,
          to,
          subject,
          ...(content.text !== undefined ? { text: content.text } : {}),
          ...(content.html !== undefined ? { html: content.html } : {}),
          ...(attachments && attachments.length > 0 ? { attachments } : {}),
        });

        const providerId =
          typeof info.messageId === 'string' ? info.messageId : null;
        this.logger.log(
          `Email SENT to ${to} (messageId: ${providerId ?? 'none'})`,
        );

        return {
          recipient: to,
          status: 'SENT',
          providerId,
          error: null,
          friendlyError: null,
        };
      } catch (error: unknown) {
        const smtpError = error as SmtpErrorLike;
        lastError =
          smtpError instanceof Error
            ? smtpError.message
            : 'Unexpected Gmail SMTP error';
        lastCode = smtpError?.code;
        lastResponseCode = smtpError?.responseCode;

        this.logger.error(
          `Failed to send email to ${to} [code=${lastCode ?? 'unknown'}, responseCode=${lastResponseCode ?? 'unknown'}]: ${lastError}`,
        );

        if (
          attempt < MAX_RETRIES &&
          isRetryableError(lastResponseCode, lastError, lastCode)
        ) {
          this.logger.warn(
            `Retry ${attempt + 1}/${MAX_RETRIES} for ${to}: ${lastError}`,
          );
          await this.delay(this.retryDelayMs * (attempt + 1));
          continue;
        }

        break;
      }
    }

    return {
      recipient: to,
      status: 'FAILED',
      providerId: null,
      error: lastError,
      friendlyError: mapGmailFriendlyError(
        lastError,
        lastCode,
        lastResponseCode,
      ),
    };
  }

  async sendEmails(dto: SendEmailDto): Promise<SendEmailResponse> {
    const template = await this.templatesService.findOne(dto.templateId);
    const rendered = this.renderer.render(
      template.subject,
      template.htmlBody,
      dto.variables,
      template.variables,
    );

    const preparedAttachments = this.prepareAttachments(dto.attachments);
    const uniqueRecipients = Array.from(new Set(dto.recipients));
    const results: RecipientSendResult[] = [];
    const shouldPaceBatch = uniqueRecipients.length > BATCH_PACING_THRESHOLD;

    const attachmentSummary =
      preparedAttachments && preparedAttachments.length > 0
        ? preparedAttachments
            .map((a) => `${a.filename} (${a.content.length}B)`)
            .join(', ')
        : 'none';

    this.logger.log(
      `POST /emails/send — template="${template.name}", mode=${rendered.isPlainText ? 'plain-text' : 'html'}, recipients=${uniqueRecipients.length}, attachments=[${attachmentSummary}]`,
    );

    // Send one email per recipient so recipients never see each other's addresses.
    for (let i = 0; i < uniqueRecipients.length; i++) {
      const recipient = uniqueRecipients[i];
      const result = await this.sendSingleWithRetry(
        recipient,
        rendered.subject,
        rendered.isPlainText
          ? { text: rendered.text }
          : { html: rendered.html },
        preparedAttachments,
      );

      await this.logsService.create({
        templateId: template.id,
        recipient,
        subject: rendered.subject,
        status: result.status,
        providerId: result.providerId,
        error: result.friendlyError ?? result.error,
      });

      results.push(result);

      if (shouldPaceBatch && i < uniqueRecipients.length - 1) {
        await this.delay(BATCH_PACING_DELAY_MS);
      }
    }

    const sentCount = results.filter((r) => r.status === 'SENT').length;
    const failedCount = results.length - sentCount;

    this.logger.log(
      `Send complete — template="${template.name}", total=${results.length}, sent=${sentCount}, failed=${failedCount}`,
    );

    return {
      templateId: template.id,
      templateName: template.name,
      subject: rendered.subject,
      total: results.length,
      sentCount,
      failedCount,
      results,
    };
  }
}
