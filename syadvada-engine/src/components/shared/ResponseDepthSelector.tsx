"use client";

import type { ResponseDepth } from "@/lib/prompts/voice";

interface ResponseDepthSelectorProps {
  value: ResponseDepth;
  onChange: (depth: ResponseDepth) => void;
  disabled?: boolean;
}

const OPTIONS: Array<{
  id: ResponseDepth;
  label: string;
  hint: string;
}> = [
  { id: "simple", label: "Simple", hint: "Concise & clear" },
  { id: "detailed", label: "Detailed", hint: "Structured with examples" },
  { id: "scholarly", label: "Scholarly", hint: "Distinctions & sources" },
];

export function ResponseDepthSelector({
  value,
  onChange,
  disabled = false,
}: ResponseDepthSelectorProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5">
      <span className="font-mono text-[11px] uppercase tracking-wider text-subtle">
        Depth
      </span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Response depth">
        {OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              title={opt.hint}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                active
                  ? "bg-accent-muted text-accent-strong ring-1 ring-accent/30"
                  : "text-muted hover:text-body"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
