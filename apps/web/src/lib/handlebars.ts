import Handlebars from 'handlebars';

/**
 * Safely renders a Handlebars preview string with HTML escaping enabled.
 * Falls back to a clean placeholder if the user is mid-edit with invalid syntax.
 */
export function renderPreviewHtml(
  template: string,
  variables: Record<string, string>,
): { html: string; error: string | null } {
  try {
    const compiled = Handlebars.compile(template, {
      noEscape: false,
      strict: false,
    });
    return { html: compiled(variables), error: null };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Invalid Handlebars syntax';
    return { html: '', error: message };
  }
}

export function renderPreviewSubject(
  template: string,
  variables: Record<string, string>,
): string {
  try {
    const compiled = Handlebars.compile(template, {
      noEscape: true,
      strict: false,
    });
    return compiled(variables);
  } catch {
    return template;
  }
}
