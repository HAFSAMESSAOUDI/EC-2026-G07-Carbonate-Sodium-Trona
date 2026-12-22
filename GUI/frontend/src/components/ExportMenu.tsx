"use client";

import React, { useState } from "react";
import { Download, Eye, FileSpreadsheet, FileText, X } from "lucide-react";
import { useApp } from "./AppProvider";

interface ExportMenuProps {
  label?: string;
  onExportCsv: () => void;
  onExportPdf: () => void;
  previewTitle?: string;
  previewRows?: Array<{ label: string; value: string }>;
}

export function ExportMenu({ label, onExportCsv, onExportPdf, previewTitle, previewRows }: ExportMenuProps) {
  const { t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="btn-trona flex items-center gap-1.5 px-3.5 py-2 text-xs"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{label ?? t.common.export}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] shadow-xl">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onExportCsv();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
            >
              <FileSpreadsheet className="h-4 w-4 text-[var(--ok)]" />
              {t.common.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onExportPdf();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
            >
              <FileText className="h-4 w-4 text-[var(--err)]" />
              {t.common.exportPdf}
            </button>
            {previewRows && previewRows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPreviewOpen(true);
                }}
                className="flex w-full items-center gap-2.5 border-t border-[var(--border-warm)] px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              >
                <Eye className="h-4 w-4" />
                {t.common.preview}
              </button>
            )}
          </div>
        </>
      )}

      {previewOpen && previewRows && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="panel-card w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--surface)] px-5 py-3">
              <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
                {previewTitle ?? (lang === "fr" ? "Aperçu avant export" : "Export Preview")}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg p-1 hover:bg-[var(--surface-2)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-5">
              <table className="trona-table w-full text-left text-xs">
                <tbody>
                  {previewRows.map((r) => (
                    <tr key={r.label} className="border-b border-[var(--border-warm)]/60">
                      <td className="py-2 pr-3 font-semibold text-[var(--brown-700)]">{r.label}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--border-warm)] bg-[var(--surface)] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  onExportCsv();
                }}
                className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  onExportPdf();
                }}
                className="btn-trona px-3 py-1.5 text-xs"
              >
                PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
