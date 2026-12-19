import { BadRequestException, Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { extractTemplateVariables } from '@autoemail/shared';

export interface RenderedTemplate {
  subject: string;
  html: string;
}

@Injectable()
export class TemplateRendererService {
  /**
   * Renders subject and HTML body using Handlebars with HTML escaping enabled by default.
   * Ensures all required variables are provided and non-empty.
   */
  render(
    subjectTemplate: string,
    htmlTemplate: string,
    variables: Record<string, string>,
    requiredVariables?: string[],
  ): RenderedTemplate {
    const expectedVars =
      requiredVariables ??
      extractTemplateVariables(subjectTemplate, htmlTemplate);

    const missing = expectedVars.filter((key) => {
      const value = variables[key];
      return value === undefined || value.trim() === '';
    });

    if (missing.length > 0) {
      throw new BadRequestException({
        message: `Missing required template variable(s): ${missing.join(', ')}`,
        details: { missingVariables: missing },
      });
    }

    // Standard Handlebars {{var}} escapes HTML entities automatically.
    // Subject is plain text, so compile with noEscape to avoid entities like &amp; in email subjects.
    const compileSubject = Handlebars.compile(subjectTemplate, {
      noEscape: true,
      strict: false,
    });
    const compileHtml = Handlebars.compile(htmlTemplate, {
      noEscape: false,
      strict: false,
    });

    return {
      subject: compileSubject(variables),
      html: compileHtml(variables),
    };
  }
}
