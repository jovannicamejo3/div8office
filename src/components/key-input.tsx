"use client";

import { useId, useImperativeHandle, useRef, type ClipboardEvent, type KeyboardEvent, type Ref } from "react";

export type KeyParts = [string, string, string];
export const EMPTY_KEY: KeyParts = ["", "", ""];

export type KeyInputHandle = {
  /** Focus the first box that isn't full (or the last box). */
  focusIncomplete: () => void;
};

/**
 * Uppercase and keep only letters and digits. A leading D8 is dropped only
 * when the text is a whole key with its prefix (14 characters, e.g. a pasted
 * "D8-XXXX-XXXX-XXXX"): a key's own characters can also start with D8, in any
 * of the three groups, and must be kept.
 */
export function cleanKey(raw: string) {
  const chars = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return chars.length >= 14 && chars.startsWith("D8") ? chars.slice(2) : chars;
}

export function isKeyComplete(parts: KeyParts) {
  return parts.every((p) => p.length === 4);
}

/**
 * Segmented access-key boxes: a fixed D8 prefix, then three 4-character boxes
 * (D8-XXXX-XXXX-XXXX). Auto-advances, Backspace in an empty box goes back, and
 * pasting (or typing) a whole key into any box fills all three.
 * The full key is also submitted as a hidden form field named `name`.
 */
export function KeyInput({
  value,
  onChange,
  onFilled,
  name = "key",
  labelledBy,
  invalid,
  ref,
}: {
  value: KeyParts;
  onChange: (parts: KeyParts) => void;
  /** Called when the last box becomes full. */
  onFilled?: () => void;
  name?: string;
  labelledBy?: string;
  invalid?: boolean;
  ref?: Ref<KeyInputHandle>;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const hintId = useId();

  useImperativeHandle(ref, () => ({
    focusIncomplete() {
      const i = value.findIndex((p) => p.length < 4);
      boxes.current[i === -1 ? 2 : i]?.focus();
    },
  }));

  function fillFrom(start: number, chars: string) {
    const next = [...value] as KeyParts;
    let rest = chars;
    for (let i = start; i < 3 && rest; i++) {
      next[i] = rest.slice(0, 4);
      rest = rest.slice(4);
    }
    onChange(next);
    const firstOpen = next.findIndex((p) => p.length < 4);
    if (firstOpen === -1) {
      boxes.current[2]?.focus();
      onFilled?.();
    } else {
      boxes.current[firstOpen]?.focus();
    }
  }

  function handleInput(i: number, raw: string) {
    const chars = cleanKey(raw);
    if (chars.length > 4) return fillFrom(i, chars); // pasted or typed a whole key
    const next = [...value] as KeyParts;
    next[i] = chars;
    onChange(next);
    if (chars.length === 4) {
      if (i < 2) boxes.current[i + 1]?.focus();
      else onFilled?.();
    }
  }

  function handleKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    if (e.key === "Backspace" && !el.value && i > 0) {
      e.preventDefault();
      const prev = boxes.current[i - 1];
      if (prev) {
        prev.focus();
        prev.setSelectionRange(prev.value.length, prev.value.length);
      }
    } else if (e.key === "ArrowLeft" && el.selectionStart === 0 && i > 0) {
      e.preventDefault();
      boxes.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && el.selectionStart === el.value.length && i < 2) {
      e.preventDefault();
      boxes.current[i + 1]?.focus();
    }
  }

  function handlePaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const chars = cleanKey(e.clipboardData.getData("text"));
    if (chars.length > 4) {
      e.preventDefault();
      fillFrom(i, chars);
    }
  }

  return (
    <div role="group" aria-labelledby={labelledBy} aria-describedby={hintId} className="flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className="grid h-[52px] w-[50px] flex-none place-items-center rounded-2xl bg-brand/15 text-[15px] font-bold text-brand shadow-[inset_0_0_0_1px_rgba(255,130,0,.55)] light:text-[#a34f00] sm:w-[58px]"
      >
        D8
      </span>
      {value.map((part, i) => (
        <span key={i} className="contents">
          <span aria-hidden="true" className="text-mute">
            -
          </span>
          <input
            ref={(el) => {
              boxes.current[i] = el;
            }}
            value={part}
            onChange={(e) => handleInput(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={(e) => handlePaste(i, e)}
            onFocus={(e) => e.currentTarget.select()}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint={i === 2 ? "go" : "next"}
            placeholder="XXXX"
            aria-label={`Key part ${i + 1} of 3`}
            aria-invalid={invalid || undefined}
            className={`h-[52px] w-full min-w-0 rounded-2xl border bg-field text-center text-base font-semibold tracking-[0.12em] text-ink uppercase transition-[border-color,box-shadow,background-color] duration-150 outline-none placeholder:font-medium placeholder:tracking-[0.12em] placeholder:text-mute focus:border-brand focus:bg-brand/[0.06] focus:shadow-[0_0_0_4px_rgba(255,130,0,.16)] ${
              invalid ? "border-red-400 light:border-red-600" : part.length === 4 ? "border-brand/60" : "border-field-line"
            }`}
          />
        </span>
      ))}
      <span id={hintId} className="sr-only">
        Format D8-XXXX-XXXX-XXXX. You can paste the whole key into the first box.
      </span>
      <input type="hidden" name={name} value={`D8-${value.join("-")}`} />
    </div>
  );
}
