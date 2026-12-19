import { BadRequestException, Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import {
  extractTemplateVariables,
  isPlainTextTemplate,
} from '@autoemail/shared';

export interface RenderedTemplate {
  subject: string;
  html?: string;
  text?: string;
  isPlainText: boolean;
}

@Injectable()
export class TemplateRendererService {
  /**
   * Renders subject and body using Handlebars.
   * - Templates without HTML tags are sent as true plain text (noEscape: true, text field only).
   * - Templates with HTML tags are rendered with HTML escaping enabled by default to prevent injection.
   */
  render(
    subjectTemplate: string,
    bodyTemplate: string,
    variables: Record<string, string>,
    requiredVariables?: string[],
  ): RenderedTemplate {
    const expectedVars =
      requiredVariables ??
      extractTemplateVariables(subjectTemplate, bodyTemplate);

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

    const compileSubject = Handlebars.compile(subjectTemplate, {
      noEscape: true,
      strict: false,
    });

    const plainText = isPlainTextTemplate(bodyTemplate);

    if (plainText) {
      const compileText = Handlebars.compile(bodyTemplate, {
        noEscape: true,
        strict: false,
      });

      return {
        subject: compileSubject(variables),
        text: compileText(variables),
        isPlainText: true,
      };
    }

    const compileHtml = Handlebars.compile(bodyTemplate, {
      noEscape: false,
      strict: false,
    });

    return {
      subject: compileSubject(variables),
      html: compileHtml(variables),
      isPlainText: false,
    };
  }
}
