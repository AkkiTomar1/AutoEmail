import { z } from 'zod';

export const MAX_RECIPIENTS_PER_REQUEST = 300;
export const MAX_ATTACHMENTS_PER_EMAIL = 5;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_TOTAL_ATTACHMENT_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB total (Gmail SMTP limit)

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email address');

export const templateNameSchema = z
  .string()
  .trim()
  .min(1, 'Template name is required')
  .max(100, 'Template name must be 100 characters or fewer');

export const templateSubjectSchema = z
  .string()
  .trim()
  .min(1, 'Subject is required')
  .max(200, 'Subject must be 200 characters or fewer');

export const templateHtmlBodySchema = z
  .string()
  .trim()
  .min(1, 'HTML body is required')
  .max(200_000, 'HTML body is too large');

export const createTemplateSchema = z.object({
  name: templateNameSchema,
  subject: templateSubjectSchema,
  htmlBody: templateHtmlBodySchema,
  variables: z.array(z.string().trim().min(1)).optional(),
});

export const updateTemplateSchema = z.object({
  name: templateNameSchema.optional(),
  subject: templateSubjectSchema.optional(),
  htmlBody: templateHtmlBodySchema.optional(),
  variables: z.array(z.string().trim().min(1)).optional(),
});

export const emailAttachmentSchema = z.object({
  filename: z
    .string()
    .trim()
    .min(1, 'Attachment filename is required')
    .max(255, 'Filename must be 255 characters or fewer'),
  content: z.string().min(1, 'Attachment content is required'),
  contentType: z.string().trim().max(150).optional(),
});

export const sendEmailSchema = z.object({
  templateId: z.string().trim().min(1, 'Template is required'),
  recipients: z
    .array(emailSchema)
    .min(1, 'At least one recipient email is required')
    .max(
      MAX_RECIPIENTS_PER_REQUEST,
      `You can send to at most ${MAX_RECIPIENTS_PER_REQUEST} recipients per request`,
    ),
  variables: z.record(z.string(), z.string()),
  attachments: z
    .array(emailAttachmentSchema)
    .max(
      MAX_ATTACHMENTS_PER_EMAIL,
      `You can attach at most ${MAX_ATTACHMENTS_PER_EMAIL} files per email`,
    )
    .optional(),
});

export const emailLogStatusSchema = z.enum(['SENT', 'FAILED']);

export const logsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateTemplateDto = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateDto = z.infer<typeof updateTemplateSchema>;
export type EmailAttachmentDto = z.infer<typeof emailAttachmentSchema>;
export type SendEmailDto = z.infer<typeof sendEmailSchema>;
export type EmailLogStatus = z.infer<typeof emailLogStatusSchema>;
export type LogsQueryDto = z.infer<typeof logsQuerySchema>;

export interface TemplateDto {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RecipientSendResult {
  recipient: string;
  status: EmailLogStatus;
  providerId: string | null;
  error: string | null;
  friendlyError: string | null;
}

export interface SendEmailResponse {
  templateId: string;
  templateName: string;
  subject: string;
  total: number;
  sentCount: number;
  failedCount: number;
  results: RecipientSendResult[];
}

export interface EmailLogDto {
  id: string;
  templateId: string | null;
  templateName: string | null;
  recipient: string;
  subject: string;
  status: EmailLogStatus;
  providerId: string | null;
  error: string | null;
  sentAt: string;
}

export interface PaginatedLogsResponse {
  items: EmailLogDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  details?: unknown;
  path: string;
  timestamp: string;
}

const HANDLEBARS_VAR_REGEX = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
const HTML_TAG_REGEX = /<\s*\/?\s*[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\/?>/;
const EMAIL_EXTRACT_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/**
 * Returns true when a template body has no HTML tags and should be sent as true plain text.
 */
export function isPlainTextTemplate(body: string): boolean {
  return !HTML_TAG_REGEX.test(body);
}

/**
 * Extracts unique simple Handlebars variable names (e.g. {{name}}) from one or more strings.
 */
export function extractTemplateVariables(...sources: string[]): string[] {
  const seen = new Set<string>();
  for (const source of sources) {
    for (const match of source.matchAll(HANDLEBARS_VAR_REGEX)) {
      const varName = match[1];
      if (varName) {
        seen.add(varName);
      }
    }
  }
  return Array.from(seen);
}

/**
 * Automatically extracts valid email addresses from any raw/messy pasted text
 * (e.g. "Name <email@domain.com>", Excel columns, commas, semicolons, spaces, newlines).
 */
export function parseEmailInput(raw: string): {
  valid: string[];
  invalid: string[];
  duplicatesCount: number;
} {
  const extracted = raw.match(EMAIL_EXTRACT_REGEX) ?? [];
  const validSet = new Set<string>();
  let duplicatesCount = 0;

  for (const candidate of extracted) {
    const parsed = emailSchema.safeParse(candidate);
    if (parsed.success) {
      if (validSet.has(parsed.data)) {
        duplicatesCount++;
      } else {
        validSet.add(parsed.data);
      }
    }
  }

  // If no emails were extracted from a short single-token entry, surface it as invalid.
  const invalid: string[] = [];
  if (extracted.length === 0) {
    const tokens = raw
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    for (const token of tokens) {
      if (!emailSchema.safeParse(token).success) {
        invalid.push(token);
      }
    }
  }

  return {
    valid: Array.from(validSet),
    invalid,
    duplicatesCount,
  };
}

/**
 * Converts a variable key like "companyName" or "due_date" into a readable label.
 */
export function formatVariableLabel(variableName: string): string {
  return variableName
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (char) => char.toUpperCase());
}
