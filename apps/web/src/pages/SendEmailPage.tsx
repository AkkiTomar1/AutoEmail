import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  type SendEmailDto,
  type SendEmailResponse,
  type TemplateDto,
  formatVariableLabel,
  isPlainTextTemplate,
  sendEmailSchema,
} from '@autoemail/shared';
import { api } from '../lib/api';
import { renderPreviewHtml, renderPreviewSubject } from '../lib/handlebars';
import { RecipientInput } from '../components/RecipientInput';
import { EmailPreview } from '../components/EmailPreview';
import {
  AttachmentInput,
  type AttachmentItem,
} from '../components/AttachmentInput';

export function SendEmailPage() {
  const queryClient = useQueryClient();
  const [sendResult, setSendResult] = useState<SendEmailResponse | null>(null);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);

  const {
    data: templates = [],
    isLoading: templatesLoading,
    error: templatesError,
  } = useQuery({
    queryKey: ['templates'],
    queryFn: api.getTemplates,
  });

  const form = useForm<SendEmailDto>({
    resolver: zodResolver(sendEmailSchema),
    defaultValues: {
      templateId: '',
      recipients: [],
      variables: {},
    },
  });

  const selectedTemplateId = form.watch('templateId');
  const watchedVariables = form.watch('variables');

  const selectedTemplate: TemplateDto | undefined = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId),
    [templates, selectedTemplateId],
  );

  // Select the first template automatically once loaded.
  useEffect(() => {
    if (!selectedTemplateId && templates.length > 0) {
      form.setValue('templateId', templates[0].id);
    }
  }, [templates, selectedTemplateId, form]);

  // Ensure every variable key for the selected template exists in form state.
  useEffect(() => {
    if (!selectedTemplate) return;
    const current = form.getValues('variables');
    const next: Record<string, string> = {};
    for (const key of selectedTemplate.variables) {
      next[key] = current[key] ?? '';
    }
    form.setValue('variables', next, { shouldValidate: false });
  }, [selectedTemplate, form]);

  const previewVariables = useMemo(() => {
    const vars: Record<string, string> = {};
    if (!selectedTemplate) return vars;
    for (const key of selectedTemplate.variables) {
      const value = watchedVariables?.[key];
      vars[key] = value && value.trim() !== '' ? value : `[${key}]`;
    }
    return vars;
  }, [selectedTemplate, watchedVariables]);

  const renderedPreview = useMemo(() => {
    if (!selectedTemplate) {
      return {
        subject: '',
        html: '<p style="font-family:sans-serif;color:#64748b;padding:24px;">Select a template to preview.</p>',
        isPlainText: false,
        error: null,
      };
    }
    const plainText = isPlainTextTemplate(selectedTemplate.htmlBody);
    const subject = renderPreviewSubject(
      selectedTemplate.subject,
      previewVariables,
    );
    if (plainText) {
      const text = renderPreviewSubject(
        selectedTemplate.htmlBody,
        previewVariables,
      );
      return { subject, html: text, isPlainText: true, error: null };
    }
    const { html, error } = renderPreviewHtml(
      selectedTemplate.htmlBody,
      previewVariables,
    );
    return { subject, html, isPlainText: false, error };
  }, [selectedTemplate, previewVariables]);

  const sendMutation = useMutation({
    mutationFn: api.sendEmails,
    onSuccess: (result) => {
      setSendResult(result);
      void queryClient.invalidateQueries({ queryKey: ['logs'] });

      if (result.failedCount === 0) {
        toast.success(
          `Successfully sent ${result.sentCount} email${result.sentCount === 1 ? '' : 's'}.`,
        );
        setAttachments([]);
      } else if (result.sentCount === 0) {
        toast.error(
          `All ${result.failedCount} email${result.failedCount === 1 ? '' : 's'} failed to send.`,
        );
      } else {
        toast.warning(
          `Sent ${result.sentCount}, failed ${result.failedCount}. Check the result panel below.`,
        );
      }
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : 'Failed to send email.';
      toast.error(message);
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    if (selectedTemplate) {
      const missing = selectedTemplate.variables.filter((key) => {
        const value = data.variables[key];
        return !value || value.trim() === '';
      });
      if (missing.length > 0) {
        toast.error(`Please fill in: ${missing.join(', ')}`);
        return;
      }
    }

    setSendResult(null);
    sendMutation.mutate({
      ...data,
      attachments:
        attachments.length > 0
          ? attachments.map(({ filename, content, contentType }) => ({
              filename,
              content,
              contentType,
            }))
          : undefined,
    });
  });

  if (templatesLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Loading templates...</span>
      </div>
    );
  }

  if (templatesError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-800">
        <h2 className="font-semibold text-base mb-1">
          Could not load templates
        </h2>
        <p className="text-sm">
          Make sure the backend API is running on{' '}
          <code>http://localhost:3000</code> and try refreshing the page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Send Email
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Choose a template, enter recipients and variables, preview safely, and
          send via Gmail SMTP.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={onSubmit}
          className="lg:col-span-6 space-y-6 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-sm"
        >
          {/* Template Picker */}
          <div className="space-y-2.5">
            <label className="text-sm font-medium text-slate-700 block">
              Select Template
            </label>

            {templates.length === 0 ? (
              <p className="text-sm text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-lg p-4">
                No templates found. Run <code>npm run seed</code> or create one
                in the Templates page.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {templates.map((tpl) => {
                  const active = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        form.setValue('templateId', tpl.id, {
                          shouldValidate: true,
                        });
                        setSendResult(null);
                      }}
                      className={`text-left p-3.5 rounded-lg border transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {tpl.name}
                        </span>
                        {active && (
                          <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {tpl.variables.length} variable
                        {tpl.variables.length === 1 ? '' : 's'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recipients */}
          <Controller
            control={form.control}
            name="recipients"
            render={({ field, fieldState }) => (
              <RecipientInput
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          {/* Dynamic Template Variables */}
          {selectedTemplate && selectedTemplate.variables.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-slate-700">
                  Template Variables
                </h2>
                <span className="text-xs text-slate-500">All required</span>
              </div>

              <div className="space-y-3">
                {selectedTemplate.variables.map((variableName) => {
                  const isLongField =
                    variableName.toLowerCase().includes('message') ||
                    variableName.toLowerCase().includes('body');

                  return (
                    <div key={variableName} className="space-y-1">
                      <label
                        htmlFor={`var-${variableName}`}
                        className="text-xs font-medium text-slate-700 flex items-center gap-1.5"
                      >
                        <span>{formatVariableLabel(variableName)}</span>
                        <code className="text-[11px] font-mono text-slate-400">
                          {`{{${variableName}}}`}
                        </code>
                      </label>
                      {isLongField ? (
                        <textarea
                          id={`var-${variableName}`}
                          rows={3}
                          {...form.register(`variables.${variableName}`)}
                          placeholder={`Enter ${formatVariableLabel(variableName).toLowerCase()}...`}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                        />
                      ) : (
                        <input
                          id={`var-${variableName}`}
                          type="text"
                          {...form.register(`variables.${variableName}`)}
                          placeholder={`Enter ${formatVariableLabel(variableName).toLowerCase()}...`}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Attachments */}
          <AttachmentInput value={attachments} onChange={setAttachments} />

          {/* Submit */}
          <button
            type="submit"
            disabled={sendMutation.isPending || templates.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-semibold text-sm px-4 py-2.5 shadow-sm transition-colors"
          >
            {sendMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending emails...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Send Email</span>
              </>
            )}
          </button>
        </form>

        {/* Preview + Results */}
        <div className="lg:col-span-6 space-y-5">
          <EmailPreview
            subject={renderedPreview.subject}
            html={renderedPreview.html}
            isPlainText={renderedPreview.isPlainText}
            syntaxError={renderedPreview.error}
          />

          {sendResult && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">
                  Send Results
                </h3>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {sendResult.sentCount} Sent
                  </span>
                  {sendResult.failedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                      {sendResult.failedCount} Failed
                    </span>
                  )}
                </div>
              </div>

              <ul className="divide-y divide-slate-100">
                {sendResult.results.map((item) => (
                  <li
                    key={item.recipient}
                    className="px-4 py-3 flex items-start gap-3 text-sm"
                  >
                    {item.status === 'SENT' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 truncate">
                          {item.recipient}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            item.status === 'SENT'
                              ? 'text-emerald-700'
                              : 'text-red-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      {item.status === 'SENT' && item.providerId && (
                        <p className="text-xs text-slate-500 mt-0.5 font-mono truncate">
                          ID: {item.providerId}
                        </p>
                      )}
                      {item.status === 'FAILED' && (
                        <p className="text-xs text-red-600 mt-1">
                          {item.friendlyError ?? item.error}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
