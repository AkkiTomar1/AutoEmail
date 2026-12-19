import { type ClipboardEvent, type KeyboardEvent, useState } from 'react';
import { X } from 'lucide-react';
import {
  MAX_RECIPIENTS_PER_REQUEST,
  parseEmailInput,
} from '@autoemail/shared';

interface RecipientInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}

export function RecipientInput({
  value,
  onChange,
  error,
}: RecipientInputProps) {
  const [draft, setDraft] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);

  const commitRawInput = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const { valid, invalid } = parseEmailInput(trimmed);
    const merged = Array.from(new Set([...value, ...valid]));

    if (merged.length > MAX_RECIPIENTS_PER_REQUEST) {
      setInlineError(
        `Maximum of ${MAX_RECIPIENTS_PER_REQUEST} recipients per request.`,
      );
      onChange(merged.slice(0, MAX_RECIPIENTS_PER_REQUEST));
    } else if (invalid.length > 0) {
      setInlineError(
        `Invalid email${invalid.length > 1 ? 's' : ''}: ${invalid.join(', ')}`,
      );
      onChange(merged);
    } else {
      setInlineError(null);
      onChange(merged);
    }

    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitRawInput(draft);
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    if (pasted && /[\s,;]/.test(pasted)) {
      event.preventDefault();
      commitRawInput(`${draft} ${pasted}`);
    }
  };

  const removeRecipient = (email: string) => {
    onChange(value.filter((item) => item !== email));
    setInlineError(null);
  };

  const displayError = inlineError ?? error;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">
          Recipients
        </label>
        <span className="text-xs text-slate-500">
          {value.length} / {MAX_RECIPIENTS_PER_REQUEST}
        </span>
      </div>

      <div
        className={`min-h-[48px] w-full rounded-lg border bg-white px-2.5 py-2 flex flex-wrap items-center gap-1.5 focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition ${
          displayError ? 'border-red-400' : 'border-slate-300'
        }`}
      >
        {value.map((email) => (
          <span
            key={email}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-medium"
          >
            <span>{email}</span>
            <button
              type="button"
              onClick={() => removeRecipient(email)}
              className="hover:bg-blue-200/70 rounded-full p-0.5 transition-colors"
              aria-label={`Remove ${email}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        <input
          type="text"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (inlineError) setInlineError(null);
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={() => {
            if (draft.trim()) {
              commitRawInput(draft);
            }
          }}
          placeholder={
            value.length === 0
              ? 'Type email and press Enter or comma (paste multiple at once)'
              : 'Add another email...'
          }
          className="flex-1 min-w-[200px] text-sm text-slate-900 placeholder:text-slate-400 outline-none bg-transparent py-0.5"
        />
      </div>

      {displayError ? (
        <p className="text-xs text-red-600">{displayError}</p>
      ) : (
        <p className="text-xs text-slate-500">
          Each recipient receives an individual email and cannot see other
          addresses.
        </p>
      )}
    </div>
  );
}
