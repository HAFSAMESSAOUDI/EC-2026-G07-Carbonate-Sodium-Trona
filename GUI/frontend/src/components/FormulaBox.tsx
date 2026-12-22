"use client";

import React, { useMemo, useState } from "react";
import katex from "katex";
import { Calculator, Check, Copy } from "lucide-react";
import { useApp } from "./AppProvider";

interface FormulaBoxProps {
  number: string;
  title?: string;
  latex: string;
  legend?: Array<{ sym: string; desc: string; unit?: string }>;
  source?: string;
  exampleCalc?: () => string;
}

export function FormulaBox({ number, title, latex, legend, source, exampleCalc }: FormulaBoxProps) {
  const { t, toast } = useApp();
  const [copied, setCopied] = useState(false);
  const [exampleOut, setExampleOut] = useState<string | null>(null);

  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, { displayMode: true, throwOnError: false });
    } catch {
      return latex;
    }
  }, [latex]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      setCopied(true);
      toast(t.common.copied, "ok");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("LaTeX ready", "info");
    }
  };

  return (
    <div className="group my-4 rounded-2xl border-2 border-[var(--brown-600)]/45 bg-[var(--surface)] p-4 shadow-sm transition hover:border-[var(--accent)] hover:shadow-md">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#7A3B10] px-2 py-0.5 text-[11px] font-bold text-[#FFFAF3] dark:bg-[#C9834A] dark:text-[#1B120C]">
            Eq. {number}
          </span>
          {title && <span className="text-xs font-bold text-[var(--brown-900)]">{title}</span>}
          {source && (
            <span className="hidden rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)] sm:inline">
              {source}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {exampleCalc && (
            <button
              type="button"
              onClick={() => setExampleOut((prev) => (prev ? null : exampleCalc()))}
              className="flex items-center gap-1 rounded-lg border border-[var(--border-warm)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--brown-700)] transition hover:bg-[var(--surface-2)]"
            >
              <Calculator className="h-3.5 w-3.5" />
              {t.common.calcExample}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-lg border border-[var(--border-warm)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--brown-700)] transition hover:bg-[var(--surface-2)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t.common.copied : t.common.copyLatex}
          </button>
        </div>
      </div>

      <div
        className="overflow-x-auto rounded-xl bg-[var(--surface-card)] px-3 py-2 text-[var(--brown-900)]"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {legend && legend.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--muted)]">
          {legend.map((item) => (
            <span key={item.sym} className="inline-flex items-center gap-1">
              <strong className="text-[var(--brown-700)]">{item.sym}</strong>: {item.desc}
              {item.unit ? <em className="text-[var(--accent)]">[{item.unit}]</em> : null}
            </span>
          ))}
        </div>
      )}

      {exampleOut && (
        <div className="mt-3 rounded-xl border border-[var(--ok)]/40 bg-[var(--ok)]/10 px-3 py-2 text-xs font-medium text-[var(--text)]">
          {exampleOut}
        </div>
      )}
    </div>
  );
}
