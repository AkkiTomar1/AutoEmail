import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { MailService, mapGmailFriendlyError } from './mail.service';
import { TemplatesService } from '../templates/templates.service';
import { TemplateRendererService } from '../templates/template-renderer.service';
import { LogsService } from '../logs/logs.service';
import type { TemplateDto } from '@autoemail/shared';

const mockSendMail = jest.fn();

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

const sampleTemplate: TemplateDto = {
  id: 'tpl_1',
  name: 'Welcome',
  subject: 'Welcome {{name}}',
  htmlBody: '<p>Hello {{name}}, {{message}}</p>',
  variables: ['name', 'message'],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('MailService (Gmail SMTP)', () => {
  let configService: ConfigService;
  let templatesService: jest.Mocked<TemplatesService>;
  let logsService: jest.Mocked<LogsService>;
  let renderer: TemplateRendererService;
  let service: MailService;

  beforeEach(() => {
    jest.clearAllMocks();

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'GMAIL_USER') return 'astomar9628@gmail.com';
        if (key === 'GMAIL_APP_PASSWORD') return 'abcd efgh ijkl mnop';
        return undefined;
      }),
    } as unknown as ConfigService;

    templatesService = {
      findOne: jest.fn().mockResolvedValue(sampleTemplate),
    } as unknown as jest.Mocked<TemplatesService>;

    logsService = {
      create: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<LogsService>;

    renderer = new TemplateRendererService();
    service = new MailService(
      configService,
      templatesService,
      renderer,
      logsService,
    );
  });

  it('sends one email per unique recipient and logs each individually', async () => {
    mockSendMail
      .mockResolvedValueOnce({ messageId: '<msg-1@gmail.com>' })
      .mockResolvedValueOnce({ messageId: '<msg-2@gmail.com>' });

    const summary = await service.sendEmails({
      templateId: 'tpl_1',
      recipients: ['alice@example.com', 'bob@example.com', 'alice@example.com'],
      variables: { name: 'Team', message: 'Welcome aboard!' },
    });

    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(mockSendMail).toHaveBeenNthCalledWith(1, {
      from: 'astomar9628@gmail.com',
      to: 'alice@example.com',
      subject: 'Welcome Team',
      html: '<p>Hello Team, Welcome aboard!</p>',
    });
    expect(mockSendMail).toHaveBeenNthCalledWith(2, {
      from: 'astomar9628@gmail.com',
      to: 'bob@example.com',
      subject: 'Welcome Team',
      html: '<p>Hello Team, Welcome aboard!</p>',
    });

    expect(logsService.create).toHaveBeenCalledTimes(2);
    expect(summary.total).toBe(2);
    expect(summary.sentCount).toBe(2);
    expect(summary.failedCount).toBe(0);
  });

  it('returns per-recipient summary with friendly error on EAUTH without retrying', async () => {
    const authError = Object.assign(new Error('Invalid login: 535'), {
      code: 'EAUTH',
      responseCode: 535,
    });

    mockSendMail
      .mockResolvedValueOnce({ messageId: '<msg-ok@gmail.com>' })
      .mockRejectedValueOnce(authError);

    const summary = await service.sendEmails({
      templateId: 'tpl_1',
      recipients: ['ok@example.com', 'fail@example.com'],
      variables: { name: 'User', message: 'Hi!' },
    });

    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(summary.sentCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.results[1].status).toBe('FAILED');
    expect(summary.results[1].friendlyError).toContain('App Password');
    expect(logsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: 'fail@example.com',
        status: 'FAILED',
      }),
    );
  });

  it('retries transient SMTP errors up to 2 times and succeeds if a retry works', async () => {
    mockSendMail
      .mockRejectedValueOnce(new Error('Temporary SMTP connection reset'))
      .mockResolvedValueOnce({ messageId: '<msg-retry-ok@gmail.com>' });

    const summary = await service.sendEmails({
      templateId: 'tpl_1',
      recipients: ['alice@example.com'],
      variables: { name: 'Alice', message: 'Hello!' },
    });

    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(summary.sentCount).toBe(1);
    expect(summary.results[0].providerId).toBe('<msg-retry-ok@gmail.com>');
  });

  it('forwards base64 attachments as Buffers to Gmail SMTP', async () => {
    mockSendMail.mockResolvedValueOnce({ messageId: '<msg-att@gmail.com>' });

    const pdfBase64 = Buffer.from('Resume content').toString('base64');
    const summary = await service.sendEmails({
      templateId: 'tpl_1',
      recipients: ['recruiter@company.com'],
      variables: { name: 'Hiring Team', message: 'Please review my resume.' },
      attachments: [
        {
          filename: 'resume.pdf',
          content: pdfBase64,
          contentType: 'application/pdf',
        },
      ],
    });

    expect(summary.sentCount).toBe(1);
    expect(mockSendMail).toHaveBeenCalledWith({
      from: 'astomar9628@gmail.com',
      to: 'recruiter@company.com',
      subject: 'Welcome Hiring Team',
      html: '<p>Hello Hiring Team, Please review my resume.</p>',
      attachments: [
        {
          filename: 'resume.pdf',
          content: Buffer.from('Resume content'),
          contentType: 'application/pdf',
        },
      ],
    });
  });

  it('throws ServiceUnavailableException when Gmail credentials are missing', async () => {
    const emptyConfig = {
      get: jest.fn(() => undefined),
    } as unknown as ConfigService;
    const unconfiguredService = new MailService(
      emptyConfig,
      templatesService,
      renderer,
      logsService,
    );

    await expect(
      unconfiguredService.sendEmails({
        templateId: 'tpl_1',
        recipients: ['alice@example.com'],
        variables: { name: 'Alice', message: 'Hi' },
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});

describe('mapGmailFriendlyError', () => {
  it('maps EAUTH / 535 errors to a friendly App Password message', () => {
    const msg = mapGmailFriendlyError('Invalid login: 535', 'EAUTH', 535);
    expect(msg).toContain('App Password');
  });

  it('passes through unrelated error messages', () => {
    const msg = mapGmailFriendlyError('Connection timed out');
    expect(msg).toBe('Connection timed out');
  });
});
