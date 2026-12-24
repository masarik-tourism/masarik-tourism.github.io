import React, { useEffect, useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { normalizeArabicDigits } from '../utils/travelerStore';

interface SixDigitPinInputProps {
  value: string;
  onChange: (nextPin: string) => void;
  showDigits: boolean;
  onToggleShow?: () => void;
  showToggle?: boolean;
  showLabel?: string;
  hideLabel?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  hasError?: boolean;
  compact?: boolean;
  idPrefix?: string;
  testId?: string;
  ariaLabel?: string;
}

const PIN_LENGTH = 6;

export const SixDigitPinInput: React.FC<SixDigitPinInputProps> = ({
  value,
  onChange,
  showDigits,
  onToggleShow,
  showToggle = false,
  showLabel = 'إظهار',
  hideLabel = 'إخفاء',
  disabled = false,
  autoFocus = false,
  hasError = false,
  compact = false,
  idPrefix = 'pin-digit',
  testId = 'auth-pin-input',
  ariaLabel = '6-digit PIN',
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cleanValue = normalizeArabicDigits(value).replace(/\D/g, '').slice(0, PIN_LENGTH);
  const digits = Array.from({ length: PIN_LENGTH }, (_, idx) => cleanValue[idx] || '');

  useEffect(() => {
    if (autoFocus && !disabled) {
      const targetIndex = Math.min(cleanValue.length, PIN_LENGTH - 1);
      inputRefs.current[targetIndex]?.focus();
    }
    // Only run on mount when autoFocus is requested
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(PIN_LENGTH - 1, index));
    const el = inputRefs.current[clamped];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const commitDigits = (nextDigits: string[]) => {
    const joined = nextDigits.join('').replace(/\D/g, '').slice(0, PIN_LENGTH);
    onChange(joined);
  };

  const handleDigitChange = (index: number, rawInput: string) => {
    if (disabled) return;
    const cleaned = normalizeArabicDigits(rawInput).replace(/\D/g, '');

    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      // Keep value compact when user deletes in the middle
      const compacted = next.filter((_, i) => i !== index || next.slice(i + 1).some(Boolean));
      if (index < cleanValue.length - 1) {
        const arr = cleanValue.split('');
        arr.splice(index, 1);
        onChange(arr.join('').slice(0, PIN_LENGTH));
      } else {
        commitDigits(compacted.slice(0, PIN_LENGTH));
      }
      return;
    }

    // Handle multi-digit typing / mobile autofill / quick paste into a single box
    if (cleaned.length > 1) {
      const next = [...digits];
      let writeIdx = cleaned.length >= PIN_LENGTH ? 0 : index;
      for (const ch of cleaned) {
        if (writeIdx >= PIN_LENGTH) break;
        next[writeIdx] = ch;
        writeIdx += 1;
      }
      commitDigits(next);
      focusBox(Math.min(writeIdx, PIN_LENGTH - 1));
      return;
    }

    // Single digit entry: place at the requested index (or next empty slot if skipping ahead)
    const next = [...digits];
    if (index > cleanValue.length) {
      next[cleanValue.length] = cleaned;
      commitDigits(next);
      focusBox(Math.min(cleanValue.length + 1, PIN_LENGTH - 1));
      return;
    }

    next[index] = cleaned;
    commitDigits(next);
    if (index < PIN_LENGTH - 1) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[index]) {
        const arr = cleanValue.split('');
        arr.splice(index, 1);
        onChange(arr.join('').slice(0, PIN_LENGTH));
        if (index > 0 && !digits[index + 1]) {
          focusBox(index - 1);
        }
      } else if (index > 0) {
        const arr = cleanValue.split('');
        if (index - 1 < arr.length) {
          arr.splice(index - 1, 1);
        }
        onChange(arr.join('').slice(0, PIN_LENGTH));
        focusBox(index - 1);
      }
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (digits[index]) {
        const arr = cleanValue.split('');
        arr.splice(index, 1);
        onChange(arr.join('').slice(0, PIN_LENGTH));
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(index - 1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(index + 1);
      return;
    }

    // Reject non-numeric printable characters immediately
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const normalized = normalizeArabicDigits(e.key);
      if (!/^\d$/.test(normalized)) {
        e.preventDefault();
      }
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    e.preventDefault();
    const pasted = normalizeArabicDigits(e.clipboardData.getData('text') || '').replace(/\D/g, '');
    if (!pasted) return;

    const next = [...digits];
    let writeIdx = pasted.length >= PIN_LENGTH ? 0 : index;
    for (const ch of pasted) {
      if (writeIdx >= PIN_LENGTH) break;
      next[writeIdx] = ch;
      writeIdx += 1;
    }
    commitDigits(next);
    focusBox(Math.min(writeIdx, PIN_LENGTH - 1));
  };

  return (
    <div className="space-y-1.5" data-testid={testId}>
      <div className="flex items-center gap-2" dir="ltr">
        <div
          className={`grid grid-cols-6 flex-1 ${compact ? 'gap-1.5' : 'gap-2'}`}
          role="group"
          aria-label={ariaLabel}
        >
          {digits.map((digit, index) => {
            const isFilled = Boolean(digit);
            return (
              <input
                key={`${idPrefix}-${index}`}
                id={`${idPrefix}-${index}`}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type={showDigits ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                disabled={disabled}
                value={digit}
                data-testid={`${testId}-box-${index}`}
                aria-label={`${ariaLabel} ${index + 1}`}
                onFocus={(e) => {
                  // Clicking beyond current length jumps cleanly to the next empty box
                  if (index > cleanValue.length) {
                    focusBox(cleanValue.length);
                    return;
                  }
                  e.target.select();
                }}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={(e) => handlePaste(index, e)}
                className={`w-full ${
                  compact ? 'h-10 text-base rounded-lg' : 'h-12 sm:h-13 text-lg sm:text-xl rounded-xl'
                } border-2 text-center font-black tabular-nums transition outline-none ${
                  disabled
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : hasError
                    ? 'bg-red-50/40 border-red-400 text-[#0F2438] focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : isFilled
                    ? 'bg-[#0F2438]/[0.04] border-[#C6A052] text-[#0F2438] focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/25'
                    : 'bg-white border-slate-300 text-[#0F2438] focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/25'
                }`}
              />
            );
          })}
        </div>

        {showToggle && onToggleShow && (
          <button
            type="button"
            onClick={onToggleShow}
            disabled={disabled}
            data-testid={`${testId}-toggle-eye`}
            className={`${
              compact ? 'h-10 px-2' : 'h-12 sm:h-13 px-2.5'
            } rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-[#0F2438] flex items-center justify-center gap-1 transition cursor-pointer shrink-0 disabled:opacity-50`}
            aria-label={showDigits ? hideLabel : showLabel}
            title={showDigits ? hideLabel : showLabel}
          >
            {showDigits ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
};
