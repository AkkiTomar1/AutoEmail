import { type ChangeEvent, useRef, useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import {
  MAX_ATTACHMENTS_PER_EMAIL,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_TOTAL_ATTACHMENT_SIZE_BYTES,
  type EmailAttachmentDto,
} from '@autoemail/shared';

interface AttachmentItem extends EmailAttachmentDto {
  size: number;
}

interface AttachmentInputProps {
  value: AttachmentItem[];
  onChange: (next: AttachmentItem[]) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read file'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function AttachmentInput({ value, onChange }: AttachmentInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setError(null);

    if (value.length + files.length > MAX_ATTACHMENTS_PER_EMAIL) {
      setError(`You can attach at most ${MAX_ATTACHMENTS_PER_EMAIL} files.`);
      return;
    }

    let runningTotal = value.reduce((sum, item) => sum + item.size, 0);
    const added: AttachmentItem[] = [];

    for (const file of files) {
      if (file.size === 0) {
        setError(`"${file.name}" is empty and was skipped.`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        setError(
          `"${file.name}" exceeds the ${formatBytes(MAX_ATTACHMENT_SIZE_BYTES)} per-file limit.`,
        );
        continue;
      }
      if (runningTotal + file.size > MAX_TOTAL_ATTACHMENT_SIZE_BYTES) {
        setError(
          `Adding "${file.name}" exceeds the ${formatBytes(MAX_TOTAL_ATTACHMENT_SIZE_BYTES)} total attachment limit.`,
        );
        break;
      }

      try {
        const content = await readFileAsBase64(file);
        added.push({
          filename: file.name,
          content,
          contentType: file.type || undefined,
          size: file.size,
        });
        runningTotal += file.size;
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : `Failed to read ${file.name}`,
        );
      }
    }

    if (added.length > 0) {
      onChange([...value, ...added]);
    }
  };

  const removeAt = (index: number) => {
    onChange(value.filter((_, idx) => idx !== index));
    setError(null);
  };

  const totalSize = value.reduce((sum, item) => sum + item.size, 0);

  return (
    <div className="space-y-2 pt-2 border-t border-slate-100">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
          <Paperclip className="w-4 h-4 text-slate-500" />
          <span>Attachments</span>
          <span className="text-xs font-normal text-slate-400">(optional)</span>
        </label>
        <span className="text-xs text-slate-500">
          {value.length} / {MAX_ATTACHMENTS_PER_EMAIL}
          {totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        onChange={(event) => void handleFiles(event)}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={value.length >= MAX_ATTACHMENTS_PER_EMAIL}
        className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2.5 text-sm text-slate-600 transition-colors flex items-center justify-center gap-2"
      >
        <Paperclip className="w-4 h-4" />
        <span>Click to attach files (max 10 MB each, 25 MB total)</span>
      </button>

      {value.length > 0 && (
        <ul className="space-y-1.5">
          {value.map((item, index) => (
            <li
              key={`${item.filename}-${index}`}
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-medium text-slate-800 truncate">
                  {item.filename}
                </span>
                <span className="text-slate-400 shrink-0">
                  {formatBytes(item.size)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors"
                aria-label={`Remove ${item.filename}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export type { AttachmentItem };
