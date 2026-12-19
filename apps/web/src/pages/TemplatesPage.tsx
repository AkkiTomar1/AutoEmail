import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import {
  type CreateTemplateDto,
  type TemplateDto,
  createTemplateSchema,
  extractTemplateVariables,
  isPlainTextTemplate,
} from '@autoemail/shared';
import { api } from '../lib/api';
import { renderPreviewHtml, renderPreviewSubject } from '../lib/handlebars';
import { EmailPreview } from '../components/EmailPreview';

const STARTER_HTML = `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;padding:24px;background:#f8fafc;">
  <div style="max-width:560px;margin:0 auto;background:#fff;padding:24px;border-radius:10px;border:1px solid #e2e8f0;">
    <h1 style="margin:0 0 12px;color:#0f172a;">Hello {{name}}!</h1>
    <p style="margin:0;color:#334155;line-height:1.6;">{{message}}</p>
  </div>
</body>
</html>`;

const STARTER_PLAIN_TEXT = `Hi {{name}},

{{message}}

Best regards,
{{senderName}}`;

export function TemplatesPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['templates'],
    queryFn: api.getTemplates,
  });

  const form = useForm<CreateTemplateDto>({
    resolver: zodResolver(createTemplateSchema),
    defaultValues: {
      name: '',
      subject: '',
      htmlBody: STARTER_HTML,
    },
  });

  const subjectValue = form.watch('subject');
  const htmlBodyValue = form.watch('htmlBody');

  const detectedVariables = useMemo(
    () => extractTemplateVariables(subjectValue || '', htmlBodyValue || ''),
    [subjectValue, htmlBodyValue],
  );

  const sampleVars = useMemo(() => {
    const vars: Record<string, string> = {};
    for (const key of detectedVariables) {
      vars[key] = `[${key}]`;
    }
    return vars;
  }, [detectedVariables]);

  const isPlainText = useMemo(
    () => isPlainTextTemplate(htmlBodyValue || ''),
    [htmlBodyValue],
  );

  const preview = useMemo(() => {
    const subject = renderPreviewSubject(subjectValue || '', sampleVars);
    if (isPlainText) {
      const text = renderPreviewSubject(htmlBodyValue || '', sampleVars);
      return { subject, html: text, isPlainText: true, error: null };
    }
    const { html, error } = renderPreviewHtml(htmlBodyValue || '', sampleVars);
    return { subject, html, isPlainText: false, error };
  }, [subjectValue, htmlBodyValue, sampleVars, isPlainText]);

  const saveMutation = useMutation({
    mutationFn: async (data: CreateTemplateDto) => {
      if (editingId) {
        return api.updateTemplate(editingId, data);
      }
      return api.createTemplate(data);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success(
        editingId
          ? `Updated template "${saved.name}".`
          : `Created template "${saved.name}".`,
      );
      setEditingId(saved.id);
    },
    onError: (err: unknown) => {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save template.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteTemplate,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success('Template deleted.');
      if (editingId === res.id) {
        handleNew();
      }
    },
    onError: (err: unknown) => {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete template.',
      );
    },
  });

  const handleSelectTemplate = (tpl: TemplateDto) => {
    setEditingId(tpl.id);
    form.reset({
      name: tpl.name,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
    });
  };

  const handleNew = () => {
    setEditingId(null);
    form.reset({
      name: '',
      subject: 'Hello {{name}}',
      htmlBody: STARTER_HTML,
    });
  };

  const handleNewPlainText = () => {
    setEditingId(null);
    form.reset({
      name: '',
      subject: '{{subject}}',
      htmlBody: STARTER_PLAIN_TEXT,
    });
  };

  const onSubmit = form.handleSubmit((data) => {
    saveMutation.mutate(data);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Templates
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create, edit, and preview reusable Handlebars HTML templates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNewPlainText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold px-3.5 py-2 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Plain Text (No Design)</span>
          </button>
          <button
            type="button"
            onClick={handleNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-3.5 py-2 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New HTML Template</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Template list */}
        <aside className="lg:col-span-3 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saved Templates ({templates.length})
          </div>

          {isLoading ? (
            <div className="p-6 flex items-center justify-center text-slate-500 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading...
            </div>
          ) : templates.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No templates yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {templates.map((tpl) => {
                const selected = tpl.id === editingId;
                return (
                  <li key={tpl.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        selected
                          ? 'bg-blue-50 text-blue-900 border-l-4 border-l-blue-600'
                          : 'hover:bg-slate-50 text-slate-800 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="font-semibold text-sm truncate">
                        {tpl.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {tpl.subject}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Editor */}
        <form
          onSubmit={onSubmit}
          className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              {editingId ? 'Edit Template' : 'Create Template'}
            </h2>
            {editingId && (
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      'Delete this template? Email history will be kept.',
                    )
                  ) {
                    deleteMutation.mutate(editingId);
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Name</label>
            <input
              type="text"
              {...form.register('name')}
              placeholder="e.g. Monthly Newsletter"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {form.formState.errors.name && (
              <p className="text-xs text-red-600">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">
              Subject
            </label>
            <input
              type="text"
              {...form.register('subject')}
              placeholder="e.g. Hi {{name}}, check this out"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {form.formState.errors.subject && (
              <p className="text-xs text-red-600">
                {form.formState.errors.subject.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Body (Plain Text or HTML)
              </label>
              <span
                className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                  isPlainText
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isPlainText ? 'Plain Text' : 'HTML'}
              </span>
            </div>
            <textarea
              rows={13}
              {...form.register('htmlBody')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {form.formState.errors.htmlBody && (
              <p className="text-xs text-red-600">
                {form.formState.errors.htmlBody.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600 block">
              Detected Variables
            </span>
            {detectedVariables.length === 0 ? (
              <p className="text-xs text-slate-400">
                Use <code>{`{{name}}`}</code> syntax to add variables.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detectedVariables.map((v) => (
                  <span
                    key={v}
                    className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-mono text-slate-700"
                  >
                    {`{{${v}}}`}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-semibold px-4 py-2.5 transition-colors"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{editingId ? 'Save Changes' : 'Create Template'}</span>
          </button>
        </form>

        {/* Live Preview */}
        <div className="lg:col-span-5">
          <EmailPreview
            subject={preview.subject}
            html={preview.html}
            isPlainText={preview.isPlainText}
            syntaxError={preview.error}
            heightClassName="h-[540px]"
          />
        </div>
      </div>
    </div>
  );
}
