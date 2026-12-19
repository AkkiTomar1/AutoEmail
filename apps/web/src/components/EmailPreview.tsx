import { Eye } from 'lucide-react';

interface EmailPreviewProps {
  subject?: string;
  html: string;
  syntaxError?: string | null;
  heightClassName?: string;
}

export function EmailPreview({
  subject,
  html,
  syntaxError,
  heightClassName = 'h-[520px]',
}: EmailPreviewProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Eye className="w-4 h-4 text-slate-500" />
          <span>Live Preview</span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
          Sandboxed iframe
        </span>
      </div>

      {subject !== undefined && (
        <div className="px-4 py-2.5 border-b border-slate-200 bg-white text-sm">
          <span className="text-slate-500 mr-2 font-medium">Subject:</span>
          <span className="text-slate-900 font-medium">
            {subject || <em className="text-slate-400">No subject</em>}
          </span>
        </div>
      )}

      {syntaxError ? (
        <div className="p-4 bg-red-50 text-red-700 text-sm">
          <strong className="font-semibold">Template syntax error:</strong>{' '}
          {syntaxError}
        </div>
      ) : (
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          className={`w-full bg-slate-100 border-0 ${heightClassName}`}
        />
      )}
    </div>
  );
}
