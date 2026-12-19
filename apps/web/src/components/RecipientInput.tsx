import { type ClipboardEvent, type KeyboardEvent, useState } from 'react';
import { Trash2, X } from 'lucide-react';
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
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const commitRawInput = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const { valid, invalid, duplicatesCount } = parseEmailInput(trimmed);
    const existingSet = new Set(value);
    const newlyAdded: string[] = [];
    let skippedDupes = duplicatesCount;

    for (const email of valid) {
      if (existingSet.has(email)) {
        skippedDupes++;
      } else {
        existingSet.add(email);
        newlyAdded.push(email);
      }
    }

    const merged = [...value, ...newlyAdded];

    if (merged.length > MAX_RECIPIENTS_PER_REQUEST) {
      const kept = merged.slice(0, MAX_RECIPIENTS_PER_REQUEST);
      const dropped = merged.length - kept.length;
      onChange(kept);
      setInlineError(
        `Maximum of ${MAX_RECIPIENTS_PER_REQUEST} recipients per request (${dropped} extra email${dropped === 1 ? '' : 's'} not added).`,
      );
      setStatusNote(null);
    } else if (invalid.length > 0 && valid.length === 0) {
      setInlineError(
        `No valid email found in: ${invalid.slice(0, 3).join(', ')}${invalid.length > 3 ? '...' : ''}`,
      );
      setStatusNote(null);
    } else {
      onChange(merged);
      setInlineError(null);
      if (newlyAdded.length > 1 || skippedDupes > 0) {
        const parts: string[] = [];
        parts.push(
          `Added ${newlyAdded.length} email${newlyAdded.length === 1 ? '' : 's'}`,
        );
        if (skippedDupes > 0) {
          parts.push(
            `${skippedDupes} duplicate${skippedDupes === 1 ? '' : 's'} skipped`,
          );
        }
        setStatusNote(parts.join(' · '));
      } else {
        setStatusNote(null);
      }
    }

    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitRawInput(draft);
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
      setStatusNote(null);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    if (pasted && (/[\s,;<>]/.test(pasted) || pasted.includes('@'))) {
      event.preventDefault();
      commitRawInput(`${draft} ${pasted}`);
    }
  };

  const removeRecipient = (email: string) => {
    onChange(value.filter((item) => item !== email));
    setInlineError(null);
    setStatusNote(null);
  };

  const clearAll = () => {
    onChange([]);
    setDraft('');
    setInlineError(null);
    setStatusNote(null);
  };

  const displayError = inlineError ?? error;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium text-slate-700">Recipients</label>
        <div className="flex items-center gap-3">
          {value.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Clear all
            </button>
          )}
          <span className="text-xs text-slate-500">
            {value.length} / {MAX_RECIPIENTS_PER_REQUEST}
          </span>
        </div>
      </div>

      <div
        className={`min-h-[48px] max-h-48 overflow-y-auto w-full rounded-lg border bg-white px-2.5 py-2 flex flex-wrap items-center gap-1.5 focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition ${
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
              ? 'Paste up to 300 emails (any format — auto-extracted & separated)'
              : 'Add or paste more emails...'
          }
          className="flex-1 min-w-[200px] text-sm text-slate-900 placeholder:text-slate-400 outline-none bg-transparent py-0.5"
        />
      </div>

      {displayError ? (
        <p className="text-xs text-red-600">{displayError}</p>
      ) : statusNote ? (
        <p className="text-xs text-emerald-700 font-medium">{statusNote}</p>
      ) : (
        <p className="text-xs text-slate-500">
          Paste messy text, spreadsheets, or &ldquo;Name &lt;email&gt;&rdquo;
          lists — emails are extracted, deduplicated, and sent individually.
        </p>
      )}
    </div>
  );
}
