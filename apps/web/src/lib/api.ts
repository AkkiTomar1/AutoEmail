import type {
  ApiErrorResponse,
  CreateTemplateDto,
  PaginatedLogsResponse,
  SendEmailDto,
  SendEmailResponse,
  TemplateDto,
  UpdateTemplateDto,
} from '@autoemail/shared';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    let details: unknown;

    try {
      const body = (await response.json()) as Partial<ApiErrorResponse>;
      if (body.message) {
        errorMessage = body.message;
      }
      details = body.details;
    } catch {
      // Response body was not JSON; keep default message.
    }

    throw new ApiError(errorMessage, response.status, details);
  }

  return (await response.json()) as T;
}

export const api = {
  getTemplates: (): Promise<TemplateDto[]> => request<TemplateDto[]>('/templates'),

  getTemplate: (id: string): Promise<TemplateDto> =>
    request<TemplateDto>(`/templates/${encodeURIComponent(id)}`),

  createTemplate: (dto: CreateTemplateDto): Promise<TemplateDto> =>
    request<TemplateDto>('/templates', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  updateTemplate: (id: string, dto: UpdateTemplateDto): Promise<TemplateDto> =>
    request<TemplateDto>(`/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),

  deleteTemplate: (id: string): Promise<{ deleted: true; id: string }> =>
    request<{ deleted: true; id: string }>(
      `/templates/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  sendEmails: (dto: SendEmailDto): Promise<SendEmailResponse> =>
    request<SendEmailResponse>('/emails/send', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  getLogs: (page = 1, limit = 15): Promise<PaginatedLogsResponse> =>
    request<PaginatedLogsResponse>(
      `/emails/logs?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`,
    ),
};
