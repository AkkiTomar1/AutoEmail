import { BadRequestException } from '@nestjs/common';
import { TemplateRendererService } from './template-renderer.service';

describe('TemplateRendererService', () => {
  let service: TemplateRendererService;

  beforeEach(() => {
    service = new TemplateRendererService();
  });

  it('renders subject and HTML body with provided variables', () => {
    const result = service.render(
      'Welcome to {{company}}, {{name}}!',
      '<p>Hello {{name}}, thanks for joining {{company}}.</p>',
      { name: 'Alice', company: 'Acme & Co' },
    );

    expect(result.subject).toBe('Welcome to Acme & Co, Alice!');
    expect(result.html).toBe(
      '<p>Hello Alice, thanks for joining Acme &amp; Co.</p>',
    );
  });

  it('escapes HTML injection payloads in HTML body by default', () => {
    const result = service.render(
      'Hi {{name}}',
      '<div>{{message}}</div>',
      {
        name: 'Bob',
        message: '<script>alert("xss")</script>',
      },
    );

    expect(result.html).not.toContain('<script>');
    expect(result.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('renders templates without HTML tags as true plain text without altering characters', () => {
    const result = service.render(
      'Application for {{role}}',
      'Hi {{name}},\n\n{{message}}\n\nBest,\nA. S. Tomar',
      {
        role: 'Backend Developer',
        name: 'Hiring Team',
        message: 'Experience with Node.js & NestJS.',
      },
    );

    expect(result.isPlainText).toBe(true);
    expect(result.html).toBeUndefined();
    expect(result.text).toBe(
      'Hi Hiring Team,\n\nExperience with Node.js & NestJS.\n\nBest,\nA. S. Tomar',
    );
  });

  it('throws BadRequestException when required variables are missing or blank', () => {
    expect(() =>
      service.render(
        'Hello {{name}}',
        '<p>{{message}}</p>',
        { name: 'Alice', message: '   ' },
        ['name', 'message'],
      ),
    ).toThrow(BadRequestException);
  });
});
